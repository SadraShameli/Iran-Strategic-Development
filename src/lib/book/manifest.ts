import { type Document, isNode, LineCounter, parseDocument } from 'yaml';
import { z } from 'zod';

import { type FindingDetail, Severity } from '~/lib/book/checks/Check';
import { ManifestIssueCode } from '~/lib/book/checks/manifestIssueCodes';
import type { Diagnostic } from '~/lib/book/snapshot';
import { EntryKind } from '~/lib/book/snapshot';
import { givenTranslations, type Translations } from '~/lib/book/translations';
import { isRecord } from '~/lib/guards';
import { Locale } from '~/lib/i18n/Locale';

export interface BookManifest {
    readonly entries: readonly ManifestEntry[];
    readonly subtitle: null | string;
    readonly subtitles?: Translations | undefined;
    readonly title: string;
    readonly titles?: Translations | undefined;
    readonly volume: null | string;
    readonly volumes?: Translations | undefined;
}

export type ManifestChapter = PlannedChapter | WrittenChapter;

export type ManifestNote = PlannedNote | WrittenNote;

export interface ManifestPart {
    readonly chapters: readonly ManifestChapter[];
    readonly kind: EntryKind.Part;
    readonly number: number;
    readonly title: string;
    readonly titles?: Translations | undefined;
}

export interface ManifestResult {
    readonly issues: readonly Diagnostic[];
    readonly manifest: BookManifest | null;
}

export interface WrittenChapter {
    readonly file: string;
    readonly kind: EntryKind.Chapter;
    readonly number: number;
    readonly part: null | number;
    readonly planned: false;
    readonly titles?: Translations | undefined;
}

export interface WrittenNote {
    readonly file: string;
    readonly kind: EntryKind.Note;
    readonly label: string;
    readonly labels?: Translations | undefined;
    readonly number: number;
    readonly planned: false;
    readonly titles?: Translations | undefined;
}

export type ManifestEntry = ManifestChapter | ManifestNote | ManifestPart;

interface PlannedChapter {
    readonly kind: EntryKind.Chapter;
    readonly number: number;
    readonly part: null | number;
    readonly planned: true;
    readonly title: null | string;
    readonly titles?: Translations | undefined;
}

interface PlannedNote {
    readonly kind: EntryKind.Note;
    readonly label: string;
    readonly labels?: Translations | undefined;
    readonly number: number;
    readonly planned: true;
    readonly title: null | string;
    readonly titles?: Translations | undefined;
}

const MARKDOWN_PATH = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[^\\]+\.md$/u;
const DEFAULT_FIRST_CHAPTER = 1;
const CHAPTER_FILE = 'A chapter must be a .md file inside content/book';
const NOTE_FILE = 'A note must be a .md file inside content/book';
const PLANNED_TITLE = 'planned must be true or the planned title';
const NOTE_CHOICE = 'A note needs either planned: or file:, not both';
const CHAPTER_FORMS =
    'A chapter is a chapter file, {file: …, titles: …} or {planned: …}';
const ENTRY_FORMS =
    'An entry is a chapter file, {file: …, titles: …}, {planned: …}, {part: …, chapters: […]} or {note: …, planned: … or file: …}';

const CODE_BY_MESSAGE: ReadonlyMap<string, ManifestIssueCode> = new Map([
    [CHAPTER_FILE, ManifestIssueCode.ChapterFile],
    [CHAPTER_FORMS, ManifestIssueCode.ChapterForm],
    [ENTRY_FORMS, ManifestIssueCode.EntryForm],
    [NOTE_CHOICE, ManifestIssueCode.NoteChoice],
    [NOTE_FILE, ManifestIssueCode.NoteFile],
    [PLANNED_TITLE, ManifestIssueCode.PlannedTitle],
]);

const nameSchema = z.string().trim().min(1);

const translationsSchema = z
    .strictObject({
        [Locale.Dutch]: nameSchema.optional(),
        [Locale.English]: nameSchema.optional(),
    })
    .optional();

const chapterFileSchema = z.string().trim().regex(MARKDOWN_PATH, CHAPTER_FILE);

const noteFileSchema = z.string().trim().regex(MARKDOWN_PATH, NOTE_FILE);

const plannedSchema = z.union([z.literal(true), nameSchema], {
    error: PLANNED_TITLE,
});

const writtenChapterSchema = z.strictObject({
    file: chapterFileSchema,
    titles: translationsSchema,
});

const plannedChapterSchema = z.strictObject({
    planned: plannedSchema,
    titles: translationsSchema,
});

type ParsedChapter =
    | string
    | z.infer<typeof plannedChapterSchema>
    | z.infer<typeof writtenChapterSchema>;

const chapterSchema = parsedBy((value) =>
    parseChapter(value, unknownChapterSchema),
);

const partSchema = z.strictObject({
    chapters: z.array(chapterSchema),
    part: nameSchema,
    titles: translationsSchema,
});

const noteSchema = z
    .strictObject({
        file: noteFileSchema.optional(),
        labels: translationsSchema,
        note: nameSchema,
        planned: plannedSchema.optional(),
        titles: translationsSchema,
    })
    .refine(
        (note) => (note.file === undefined) !== (note.planned === undefined),
        {
            error: NOTE_CHOICE,
        },
    );

const unknownChapterSchema = z.never({ error: CHAPTER_FORMS });

const unknownEntrySchema = z.never({ error: ENTRY_FORMS });

type ParsedEntry =
    ParsedChapter | z.infer<typeof noteSchema> | z.infer<typeof partSchema>;

const entrySchema = parsedBy(parseEntry);

const bookManifestSchema = z
    .strictObject({
        contents: z.array(entrySchema).min(1),
        firstChapter: z.number().int().nonnegative().optional(),
        subtitle: nameSchema.optional(),
        subtitles: translationsSchema,
        title: nameSchema,
        titles: translationsSchema,
        volume: nameSchema.optional(),
        volumes: translationsSchema,
    })
    .superRefine((manifest, context) => {
        const seen = new Set<string>();
        for (const { file, path } of listedFiles(manifest.contents)) {
            if (seen.has(file)) {
                context.addIssue({
                    code: 'custom',
                    message: `${file} is listed more than once`,
                    params: { file },
                    path,
                });
            }
            seen.add(file);
        }
    });

type ParsedManifest = z.infer<typeof bookManifestSchema>;

export function manifestChapters(manifest: BookManifest): ManifestChapter[] {
    return manifest.entries.flatMap((entry) => {
        switch (entry.kind) {
            case EntryKind.Chapter: {
                return [entry];
            }
            case EntryKind.Note: {
                return [];
            }
            case EntryKind.Part: {
                return entry.chapters;
            }
        }
    });
}

export function manifestNotes(manifest: BookManifest): ManifestNote[] {
    return manifest.entries.filter(
        (entry): entry is ManifestNote => entry.kind === EntryKind.Note,
    );
}

export function manifestParts(manifest: BookManifest): ManifestPart[] {
    return manifest.entries.filter(
        (entry): entry is ManifestPart => entry.kind === EntryKind.Part,
    );
}

export function parseManifest(text: string, file: string): ManifestResult {
    const lineCounter = new LineCounter();
    const document = parseDocument(text, { lineCounter, prettyErrors: false });
    if (document.errors.length > 0) {
        return {
            issues: document.errors.map((error) => {
                const { col, line } = lineCounter.linePos(error.pos[0]);
                return {
                    column: col,
                    detail: {
                        values: { message: error.message },
                        variant: ManifestIssueCode.Syntax,
                    },
                    file,
                    line,
                    message: error.message,
                    severity: Severity.Error,
                };
            }),
            manifest: null,
        };
    }
    const parsed = bookManifestSchema.safeParse(document.toJS());
    if (!parsed.success) {
        return {
            issues: parsed.error.issues.map((issue) => ({
                ...positionOf(document, issue.path, lineCounter),
                detail: detailOf(document, issue),
                file,
                message: describeIssue(issue.path, issue.message),
                severity: Severity.Error,
            })),
            manifest: null,
        };
    }
    return { issues: [], manifest: normalized(parsed.data) };
}

export function writtenEntries(
    manifest: BookManifest,
): (WrittenChapter | WrittenNote)[] {
    return manifest.entries.flatMap((entry) => {
        const members =
            entry.kind === EntryKind.Part ? entry.chapters : [entry];
        return members.filter(
            (member): member is WrittenChapter | WrittenNote => !member.planned,
        );
    });
}

function describeIssue(path: readonly PropertyKey[], message: string): string {
    return path.length === 0
        ? message
        : `${path.map(String).join('.')}: ${message}`;
}

function detailOf(document: Document, issue: z.core.$ZodIssue): FindingDetail {
    const known = CODE_BY_MESSAGE.get(issue.message);
    if (known !== undefined) return { values: {}, variant: known };
    if (issue.code === 'unrecognized_keys') {
        return {
            values: { field: issue.keys.join(', ') },
            variant: ManifestIssueCode.FieldUnknown,
        };
    }
    const field = fieldIn(issue.path);
    if (field === undefined) {
        return { values: {}, variant: ManifestIssueCode.WithoutFields };
    }
    const file: unknown =
        issue.code === 'custom' ? issue.params?.file : undefined;
    if (typeof file === 'string') {
        return { values: { file }, variant: ManifestIssueCode.FileRepeated };
    }
    if (issue.code === 'invalid_type') {
        return {
            values: { field },
            variant: document.hasIn(issue.path.map(String))
                ? ManifestIssueCode.FieldWrong
                : ManifestIssueCode.FieldMissing,
        };
    }
    if (issue.code === 'too_small') {
        return issue.origin === 'array'
            ? { values: {}, variant: ManifestIssueCode.ContentsEmpty }
            : {
                  values: { field },
                  variant:
                      issue.origin === 'string'
                          ? ManifestIssueCode.FieldEmpty
                          : ManifestIssueCode.FieldWrong,
              };
    }
    return {
        values: { message: issue.message },
        variant: ManifestIssueCode.Other,
    };
}

function fieldIn(path: readonly PropertyKey[]): string | undefined {
    return path.findLast((step) => typeof step === 'string');
}

function listedFiles(
    contents: readonly ParsedEntry[],
): { file: string; path: PropertyKey[] }[] {
    return contents.flatMap((entry, index) =>
        typeof entry === 'object' && 'part' in entry
            ? entry.chapters.flatMap((chapter, position) =>
                  listedFile(chapter, [
                      'contents',
                      index,
                      'chapters',
                      position,
                  ]),
              )
            : listedFile(entry, ['contents', index]),
    );
}

function listedFile(
    entry: ParsedChapter | z.infer<typeof noteSchema>,
    path: PropertyKey[],
): { file: string; path: PropertyKey[] }[] {
    if (typeof entry === 'string') return [{ file: entry, path }];
    return 'file' in entry && entry.file !== undefined
        ? [{ file: entry.file, path: [...path, 'file'] }]
        : [];
}

function normalized(parsed: ParsedManifest): BookManifest {
    let chapters = (parsed.firstChapter ?? DEFAULT_FIRST_CHAPTER) - 1;
    let parts = 0;
    let notes = 0;
    const chapterOf = (
        chapter: ParsedChapter,
        part: null | number,
    ): ManifestChapter => {
        chapters += 1;
        const { titles, ...entry } =
            typeof chapter === 'string' ? { file: chapter } : chapter;
        const place = {
            kind: EntryKind.Chapter,
            number: chapters,
            part,
            titles: givenTranslations(titles),
        } as const;
        return 'file' in entry
            ? { ...place, file: entry.file, planned: false }
            : { ...place, planned: true, title: plannedTitle(entry.planned) };
    };
    return {
        entries: parsed.contents.map((entry): ManifestEntry => {
            if (
                typeof entry === 'string' ||
                !('part' in entry || 'note' in entry)
            ) {
                return chapterOf(entry, null);
            }
            if ('part' in entry) {
                parts += 1;
                const number = parts;
                return {
                    chapters: entry.chapters.map((chapter) =>
                        chapterOf(chapter, number),
                    ),
                    kind: EntryKind.Part,
                    number,
                    title: entry.part,
                    titles: givenTranslations(entry.titles),
                };
            }
            notes += 1;
            const note = {
                kind: EntryKind.Note,
                label: entry.note,
                labels: givenTranslations(entry.labels),
                number: notes,
                titles: givenTranslations(entry.titles),
            } as const;
            return entry.file === undefined
                ? { ...note, planned: true, title: plannedTitle(entry.planned) }
                : { ...note, file: entry.file, planned: false };
        }),
        subtitle: parsed.subtitle ?? null,
        subtitles: givenTranslations(parsed.subtitles),
        title: parsed.title,
        titles: givenTranslations(parsed.titles),
        volume: parsed.volume ?? null,
        volumes: givenTranslations(parsed.volumes),
    };
}

function parseChapter(
    value: unknown,
    unknownSchema: z.ZodType<never>,
): z.ZodSafeParseResult<ParsedChapter> {
    if (typeof value === 'string') return chapterFileSchema.safeParse(value);
    if (isRecord(value) && 'file' in value) {
        return writtenChapterSchema.safeParse(value);
    }
    return isRecord(value) && 'planned' in value
        ? plannedChapterSchema.safeParse(value)
        : unknownSchema.safeParse(value);
}

function parsedBy<Parsed>(
    parse: (value: unknown) => z.ZodSafeParseResult<Parsed>,
) {
    return z.unknown().transform((value, context): Parsed => {
        const result = parse(value);
        if (result.success) return result.data;
        for (const issue of result.error.issues) {
            context.addIssue({ ...issue });
        }
        return z.NEVER;
    });
}

function parseEntry(value: unknown): z.ZodSafeParseResult<ParsedEntry> {
    if (isRecord(value) && 'part' in value) return partSchema.safeParse(value);
    return isRecord(value) && 'note' in value
        ? noteSchema.safeParse(value)
        : parseChapter(value, unknownEntrySchema);
}

function plannedTitle(planned: string | true | undefined): null | string {
    return typeof planned === 'string' ? planned : null;
}

function positionOf(
    document: Document,
    path: readonly PropertyKey[],
    lineCounter: LineCounter,
): { column?: number; line?: number } {
    for (let length = path.length; length >= 0; length--) {
        const node: unknown = document.getIn(
            path.slice(0, length).map(String),
            true,
        );
        const start = isNode(node) ? node.range?.[0] : undefined;
        if (start !== undefined) {
            const { col, line } = lineCounter.linePos(start);
            return { column: col, line };
        }
    }
    const root = document.contents;
    const rootStart = isNode(root) ? root.range?.[0] : undefined;
    if (rootStart === undefined) return {};
    const { col, line } = lineCounter.linePos(rootStart);
    return { column: col, line };
}

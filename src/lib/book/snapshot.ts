import { z } from 'zod';

import { Severity } from '~/lib/book/checks/Check';

export enum BlockKind {
    Heading = 'heading',
    Paragraph = 'paragraph',
    ListItem = 'list-item',
    Quote = 'quote',
    TableRow = 'table-row',
    Code = 'code',
}

export enum BuildState {
    Succeeded = 'succeeded',
    Failed = 'failed',
}

export enum EntryKind {
    Part = 'part',
    Chapter = 'chapter',
    Note = 'note',
}

export const SNAPSHOT_SCHEMA_VERSION = 2;
export const BUILDING_HEADER = 'X-Book-Building';
export const ORDER_HEADER = 'X-Book-Order';

const pageNumber = z.number().int().positive();
const count = z.number().int().nonnegative();
const chapterNumber = count;
const timestamp = z.iso.datetime();
const sha256 = z.string().regex(/^[\da-f]{64}$/u);

const pageRangeSchema = z
    .object({ end: pageNumber, start: pageNumber })
    .refine((range) => range.start <= range.end, {
        error: 'A page range must not end before it starts',
    });

const findingValueSchema = z.union([z.number(), z.string()]);

export const findingDetailSchema = z.object({
    values: z.record(z.string(), findingValueSchema),
    variant: z.string().min(1),
});

const diagnosticSchema = z.object({
    column: pageNumber.optional(),
    detail: findingDetailSchema.optional(),
    file: z.string().min(1).optional(),
    line: pageNumber.optional(),
    message: z.string(),
    severity: z.enum(Severity),
});

const buildSchema = z.object({
    diagnostics: z.array(diagnosticSchema),
    durationMs: count,
    finishedAt: timestamp,
    sourceSha: sha256.optional(),
    state: z.enum(BuildState),
});

const sectionSchema = z.object({
    id: z.string().min(1),
    level: z.number().int().min(2).max(6),
    page: pageNumber,
    title: z.string(),
    top: z.number().nonnegative(),
});

const checkSchema = z.object({
    code: z.string().min(1),
    detail: findingDetailSchema.optional(),
    file: z.string().min(1),
    line: pageNumber.optional(),
    message: z.string(),
    severity: z.enum(Severity),
});

const chapterSchema = z.object({
    file: z.string().min(1).optional(),
    label: z.string().min(1),
    modifiedAt: timestamp.optional(),
    number: chapterNumber,
    pages: pageRangeSchema,
    part: pageNumber.nullable(),
    planned: z.boolean(),
    sections: z.array(sectionSchema),
    title: z.string(),
    words: count,
});

const noteSchema = z.object({
    file: z.string().min(1).optional(),
    label: z.string().min(1),
    modifiedAt: timestamp.optional(),
    number: pageNumber,
    pages: pageRangeSchema,
    planned: z.boolean(),
    sections: z.array(sectionSchema),
    title: z.string(),
    words: count,
});

const entrySchema = z.object({
    kind: z.enum(EntryKind),
    number: count,
});

const partSchema = z.object({
    label: z.string().min(1),
    number: pageNumber,
    page: pageNumber,
    title: z.string().min(1),
});

const blockSchema = z
    .object({
        chapter: chapterNumber.nullable(),
        id: z.string().min(1),
        kind: z.enum(BlockKind),
        line: pageNumber,
        note: pageNumber.nullable(),
        pages: pageRangeSchema,
        sectionId: z.string().min(1).nullable(),
        text: z.string(),
    })
    .refine((block) => (block.chapter === null) !== (block.note === null), {
        error: 'A block belongs to exactly one chapter or note',
    });

const bookInfoSchema = z.object({
    pageCount: count,
    pageLabels: z.array(z.string()),
    subtitle: z.string().min(1).optional(),
    title: z.string(),
    volume: z.string().min(1).optional(),
});

const statsSchema = z.object({
    chapters: count,
    characters: count,
    notes: count,
    plannedChapters: count,
    sections: count,
    words: count,
});

export const bookSnapshotSchema = z.object({
    blocks: z.array(blockSchema),
    book: bookInfoSchema,
    build: buildSchema,
    builtAt: timestamp.nullable(),
    chapters: z.array(chapterSchema),
    checks: z.array(checkSchema).optional(),
    entries: z.array(entrySchema),
    manifestSha: sha256.optional(),
    notes: z.array(noteSchema),
    parts: z.array(partSchema),
    schemaVersion: z.literal(SNAPSHOT_SCHEMA_VERSION),
    stats: statsSchema,
    version: sha256.nullable(),
});

export type BookInfo = z.infer<typeof bookInfoSchema>;
export type BookSnapshot = z.infer<typeof bookSnapshotSchema>;
export type BuildInfo = z.infer<typeof buildSchema>;
export type Diagnostic = z.infer<typeof diagnosticSchema>;
export type PageSpan = z.infer<typeof pageRangeSchema>;
export type SnapshotBlock = z.infer<typeof blockSchema>;
export type SnapshotChapter = z.infer<typeof chapterSchema>;
export type SnapshotCheck = z.infer<typeof checkSchema>;
export type SnapshotEntry = z.infer<typeof entrySchema>;
export type SnapshotNote = z.infer<typeof noteSchema>;
export type SnapshotPart = z.infer<typeof partSchema>;
export type SnapshotSection = z.infer<typeof sectionSchema>;

export function emptySnapshot(
    book: Omit<BookInfo, 'pageCount' | 'pageLabels'>,
    build: BuildInfo,
): BookSnapshot {
    return {
        blocks: [],
        book: { ...book, pageCount: 0, pageLabels: [] },
        build,
        builtAt: null,
        chapters: [],
        entries: [],
        notes: [],
        parts: [],
        schemaVersion: SNAPSHOT_SCHEMA_VERSION,
        stats: {
            chapters: 0,
            characters: 0,
            notes: 0,
            plannedChapters: 0,
            sections: 0,
            words: 0,
        },
        version: null,
    };
}

export function withBuild(
    snapshot: BookSnapshot,
    build: BuildInfo,
): BookSnapshot {
    return { ...snapshot, build };
}

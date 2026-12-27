import { z } from 'zod';

import { Severity } from '~/lib/book/checks/Check';
import {
    BlockKind,
    BuildState,
    EntryKind,
    SNAPSHOT_SCHEMA_VERSION,
} from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';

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

const findingDetailSchema = z.object({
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

const translationsSchema = z
    .object({
        [Locale.Dutch]: z.string().min(1).optional(),
        [Locale.English]: z.string().min(1).optional(),
        [Locale.Persian]: z.string().optional(),
    })
    .optional();

const chapterSchema = z.object({
    file: z.string().min(1).optional(),
    label: z.string().min(1),
    labels: translationsSchema,
    modifiedAt: timestamp.optional(),
    number: chapterNumber,
    pages: pageRangeSchema,
    part: pageNumber.nullable(),
    planned: z.boolean(),
    sections: z.array(sectionSchema),
    title: z.string(),
    titles: translationsSchema,
    words: count,
});

const noteSchema = z.object({
    file: z.string().min(1).optional(),
    label: z.string().min(1),
    labels: translationsSchema,
    modifiedAt: timestamp.optional(),
    number: pageNumber,
    pages: pageRangeSchema,
    planned: z.boolean(),
    sections: z.array(sectionSchema),
    title: z.string(),
    titles: translationsSchema,
    words: count,
});

const entrySchema = z.object({
    kind: z.enum(EntryKind),
    number: count,
});

const partSchema = z.object({
    label: z.string().min(1),
    labels: translationsSchema,
    number: pageNumber,
    page: pageNumber,
    title: z.string().min(1),
    titles: translationsSchema,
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
    subtitles: translationsSchema,
    title: z.string(),
    titles: translationsSchema,
    volume: z.string().min(1).optional(),
    volumes: translationsSchema,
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

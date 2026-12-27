import { z } from 'zod';

import {
    PlacementPosition,
    StructureOp,
} from '~/lib/book/editing/structureEdits';
import { EntryKind } from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';

const SHA256 = /^[\da-f]{64}$/u;
const LONGEST_TITLE = 300;
const LONGEST_TEXT = 5_000_000;

export const sha256Schema = z.string().regex(SHA256, 'a 64-character sha256');
export const fileSchema = z.string().min(1).max(LONGEST_TITLE);
export const textSchema = z
    .string()
    .max(LONGEST_TEXT)
    .refine((text) => !text.includes('\0'), 'text without NUL characters');
export const revisionSchema = z
    .string()
    .regex(/^[\da-f]{32}$/u, 'a 32-character version id');

const titleSchema = z.string().trim().min(1).max(LONGEST_TITLE);

const translationsSchema = z
    .strictObject({
        [Locale.Dutch]: titleSchema.optional(),
        [Locale.English]: titleSchema.optional(),
    })
    .optional();

const guardShape = {
    expect: z.strictObject({
        file: fileSchema.optional(),
        title: z.string().max(LONGEST_TITLE).optional(),
    }),
    manifestSha: sha256Schema,
};

const entryRefSchema = z.strictObject({
    kind: z.enum(EntryKind),
    number: z.number().int().nonnegative(),
});

const placementSchema = z.union([
    z.strictObject({
        part: z.number().int().positive().optional(),
        position: z.literal(PlacementPosition.End),
    }),
    z.strictObject({
        position: z.enum([PlacementPosition.Before, PlacementPosition.After]),
        target: entryRefSchema,
    }),
]);

const newEntrySchema = z.discriminatedUnion('kind', [
    z.strictObject({
        kind: z.literal(EntryKind.Chapter),
        title: titleSchema,
        titles: translationsSchema,
        write: z.boolean().optional(),
    }),
    z.strictObject({
        kind: z.literal(EntryKind.Note),
        label: titleSchema,
        labels: translationsSchema,
        title: titleSchema,
        titles: translationsSchema,
        write: z.boolean().optional(),
    }),
    z.strictObject({
        kind: z.literal(EntryKind.Part),
        title: titleSchema,
        titles: translationsSchema,
    }),
]);

const looseTextSchema = z.strictObject({
    file: fileSchema,
    kind: z.enum([EntryKind.Chapter, EntryKind.Note]),
    label: titleSchema.optional(),
});

export const structureSchema = z.discriminatedUnion('op', [
    z.strictObject({
        ...guardShape,
        entry: newEntrySchema,
        op: z.literal(StructureOp.Insert),
        placement: placementSchema,
    }),
    z.strictObject({
        ...guardShape,
        entry: entryRefSchema,
        op: z.literal(StructureOp.Move),
        placement: placementSchema,
    }),
    z.strictObject({
        ...guardShape,
        entry: looseTextSchema,
        op: z.literal(StructureOp.PutBack),
        placement: placementSchema,
    }),
    z.strictObject({
        ...guardShape,
        entry: entryRefSchema,
        label: titleSchema.optional(),
        labels: translationsSchema,
        op: z.literal(StructureOp.Rename),
        title: titleSchema.optional(),
        titles: translationsSchema,
    }),
    z.strictObject({
        ...guardShape,
        entry: entryRefSchema,
        op: z.literal(StructureOp.Remove),
    }),
    z.strictObject({
        ...guardShape,
        op: z.literal(StructureOp.Undo),
        text: z
            .strictObject({
                after: sha256Schema,
                before: sha256Schema,
                file: fileSchema,
            })
            .optional(),
        to: sha256Schema,
    }),
]);

export const newBookSchema = z.strictObject({
    chapter: titleSchema,
    chapterTitles: translationsSchema,
    title: titleSchema,
    titles: translationsSchema,
});

export const startSchema = z.strictObject({
    ...guardShape,
    entry: z.strictObject({
        kind: z.enum([EntryKind.Chapter, EntryKind.Note]),
        number: z.number().int().nonnegative(),
    }),
    title: titleSchema.optional(),
});

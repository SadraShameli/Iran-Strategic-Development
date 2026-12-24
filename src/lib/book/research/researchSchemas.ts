import { z } from 'zod';

import type { ResearchDocument } from '~/lib/book/research/researchDocument';
import type { ResearchIndex } from '~/lib/book/research/researchIndex';
import type { ResearchSearchResult } from '~/lib/book/research/researchSearch';

import { DocumentKind } from '~/lib/book/corpus/enums';

export interface TimedSearchResult extends ResearchSearchResult {
    readonly elapsedMs: number;
}

const lineSchema = z.number().int().positive();
const countSchema = z.number().int().nonnegative();
const kindSchema = z.enum(DocumentKind);

const partSchema = z.object({
    end: lineSchema,
    start: lineSchema,
    title: z.string(),
});

const entrySchema = z.object({
    file: z.string(),
    id: z.string(),
    kind: kindSchema,
    parts: z.array(partSchema),
    title: z.string(),
    words: countSchema,
});

const groupSchema = z.object({
    documents: z.array(entrySchema),
    kind: kindSchema,
    label: z.string(),
});

const indexSchema = z.object({ kinds: z.array(groupSchema) });

const documentSchema = z.object({
    body: z.string(),
    bodyStartLine: lineSchema,
    id: z.string(),
    kind: kindSchema,
    source: z.string().nullable(),
    title: z.string(),
});

const segmentSchema = z.object({ match: z.boolean(), text: z.string() });

const hitSchema = z.object({
    line: lineSchema,
    snippet: z.array(segmentSchema),
});

const matchesSchema = z.object({
    hits: z.array(hitSchema),
    id: z.string(),
    kind: kindSchema,
    matchCount: countSchema,
    title: z.string(),
});

const searchSchema = z.object({
    documents: z.array(matchesSchema),
    elapsedMs: z.number().nonnegative(),
    isComplete: z.boolean(),
    matchCount: countSchema,
});

export function parseDocumentResponse(body: unknown): null | ResearchDocument {
    const result = documentSchema.safeParse(body);
    return result.success ? result.data : null;
}

export function parseIndexResponse(body: unknown): null | ResearchIndex {
    const result = indexSchema.safeParse(body);
    return result.success ? result.data : null;
}

export function parseSearchResponse(body: unknown): null | TimedSearchResult {
    const result = searchSchema.safeParse(body);
    return result.success ? result.data : null;
}

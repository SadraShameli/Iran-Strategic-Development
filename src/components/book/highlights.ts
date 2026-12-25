import { z } from 'zod';

import type { HitMark, ViewerTarget } from '~/components/book/viewer/types';

const PDF_ID_PATTERN = /^(?:[\da-f]{40}|[\da-f]{64})$/u;

const CONTEXT_ABOVE_HIT_POINTS = 72;

const hitSchema = z.object({
    page: z.number().int().positive(),
    y: z.number().nonnegative(),
});

const highlightResponseSchema = z.object({
    hits: z.array(hitSchema),
    pdf: z.string().regex(PDF_ID_PATTERN),
});

export type HighlightHit = HighlightResult['hits'][number];
export type HighlightResult = z.infer<typeof highlightResponseSchema>;

export function firstHitIndex(
    hits: readonly HighlightHit[],
    page: number,
): null | number {
    if (hits.length === 0) return null;
    const index = hits.findIndex((hit) => hit.page >= page);
    return index === -1 ? hits.length - 1 : index;
}

export function hitMark(
    hits: readonly HighlightHit[],
    index: null | number,
): HitMark | null {
    const hit = index === null ? undefined : hits[index];
    if (!hit || index === null) return null;
    const first = hits.findIndex(({ page }) => page === hit.page);
    return {
        lines: hits.filter(({ page }) => page === hit.page).map(({ y }) => y),
        order: index - first,
        page: hit.page,
    };
}

export function hitTarget(hit: HighlightHit): ViewerTarget {
    return {
        page: hit.page,
        top: Math.max(0, hit.y - CONTEXT_ABOVE_HIT_POINTS),
    };
}

export function parseHighlightResponse(body: unknown): HighlightResult | null {
    const parsed = highlightResponseSchema.safeParse(body);
    if (!parsed.success) return null;
    return {
        hits: parsed.data.hits.toSorted((a, b) => a.page - b.page || a.y - b.y),
        pdf: parsed.data.pdf,
    };
}

const HIT_JUMP_WINDOW_PAGES = 2;

export interface HitJump {
    readonly index: null | number;
    readonly target: null | ViewerTarget;
}

export function planHitJump(
    hits: readonly HighlightHit[],
    anchor: null | number,
): HitJump {
    const index = firstHitIndex(hits, anchor ?? 1);
    const hit = index === null ? undefined : hits[index];
    if (index === null || !hit) return { index: null, target: null };
    const isNearAnchor =
        anchor === null ||
        (hit.page >= anchor && hit.page - anchor <= HIT_JUMP_WINDOW_PAGES);
    return { index, target: isNearAnchor ? hitTarget(hit) : null };
}

export function steppedHitIndex(
    hits: readonly HighlightHit[],
    current: null | number,
    page: number,
    direction: -1 | 1,
): number {
    const upcoming = hits.findIndex((hit) => hit.page >= page);
    const following = upcoming === -1 ? hits.length : upcoming;
    const from = current ?? (direction === 1 ? following - 1 : following);
    return (from + direction + hits.length) % hits.length;
}

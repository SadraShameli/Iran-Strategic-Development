import { markdownLanguage } from '@codemirror/lang-markdown';

import { lineEnd, lineStart } from '~/lib/book/editing/textLines';

import type { EditPlan, TextEdit, TextSelection } from './markdownCommands';

export enum EmphasisMarker {
    Bold = '**',
    Italic = '*',
}

interface Region {
    readonly crossable: readonly TextSelection[];
    readonly parts: readonly TextSelection[];
    readonly skipped: readonly TextSelection[];
    readonly spans: readonly Span[];
}

interface Span {
    readonly close: TextSelection;
    readonly open: TextSelection;
}

const MARKER_BY_NODE: ReadonlyMap<string, EmphasisMarker> = new Map([
    ['Emphasis', EmphasisMarker.Italic],
    ['StrongEmphasis', EmphasisMarker.Bold],
]);
const TEXT_NODE = /^(?:ATXHeading\d|Paragraph|SetextHeading\d|TableCell)$/u;
const SKIPPED_NODE = /^(?:EmphasisMark|HardBreak|HeaderMark|QuoteMark)$/u;
const CROSSABLE_NODE = /^(?:Emphasis|Escape|InlineCode|Link|StrongEmphasis)$/u;
const SPACE = /\s/u;
const WORD = /[\p{L}\p{N}]/u;
const PUNCTUATION = /[\p{P}\p{S}]/u;
const LINE_PREFIX =
    /^\s*(?:>\s?)*(?:#{1,6}\s+|(?:[-*+]|[\d۰-۹]+[.)])\s+|\|\s*)?/u;
const STARS_BEFORE = /\**$/u;
const STARS_AFTER = /^\**/u;

export function emphasisPlan(
    text: string,
    selection: TextSelection,
    marker: EmphasisMarker,
): EditPlan {
    return selection.from === selection.to
        ? cursorPlan(text, selection.from, marker)
        : rangePlan(text, selection, marker);
}

function blockAround(text: string, selection: TextSelection): TextSelection {
    let from = lineStart(text, selection.from);
    while (from > 0) {
        const previous = lineStart(text, from - 1);
        if (lineAt(text, previous).trim() === '') break;
        from = previous;
    }
    let to = lineEnd(text, selection.to);
    while (to < text.length && lineAt(text, to + 1).trim() !== '') {
        to = lineEnd(text, to + 1);
    }
    return { from, to };
}

function clear(span: Span, offset: number): TextEdit[] {
    return [span.open, span.close].map(({ from, to }) => ({
        from: from + offset,
        insert: '',
        to: to + offset,
    }));
}

function closable(
    source: string,
    part: TextSelection,
    removals: readonly TextEdit[],
): TextSelection {
    let { from, to } = part;
    while (from < to && isTight(source, from, from, -1, removals)) from += 1;
    while (from < to && isTight(source, to - 1, to, 1, removals)) to -= 1;
    return { from, to };
}

function cursorPlan(
    text: string,
    cursor: number,
    marker: EmphasisMarker,
): EditPlan {
    const size = marker.length;
    const before = STARS_BEFORE.exec(text.slice(0, cursor))?.[0].length ?? 0;
    const after = STARS_AFTER.exec(text.slice(cursor))?.[0].length ?? 0;
    const stars = Math.min(before, after);
    if (
        marker === EmphasisMarker.Bold ? stars === 2 || stars === 3 : stars % 2
    ) {
        return {
            edits: [{ from: cursor - size, insert: '', to: cursor + size }],
            selection: { from: cursor - size, to: cursor - size },
        };
    }
    const block = blockAround(text, { from: cursor, to: cursor });
    const { spans } = regionOf(text.slice(block.from, block.to), marker);
    const at = cursor - block.from;
    const span = spans.find(
        ({ close, open }) => open.to <= at && at <= close.from,
    );
    if (at === span?.close.from) {
        const outside = span.close.to + block.from;
        return { edits: [], selection: { from: outside, to: outside } };
    }
    if (span !== undefined) {
        return {
            edits: clear(span, block.from),
            selection: { from: cursor - size, to: cursor - size },
        };
    }
    const start = lineStart(text, cursor);
    const prefix = LINE_PREFIX.exec(lineAt(text, start))?.[0].length ?? 0;
    const place = Math.max(cursor, start + prefix);
    return {
        edits: [{ from: place, insert: marker + marker, to: place }],
        selection: { from: place + size, to: place + size },
    };
}

function insertion(at: number, insert: string): TextEdit {
    return { from: at, insert, to: at };
}

function inside({ close, open }: Span): TextSelection {
    return { from: open.to, to: close.from };
}

function isTight(
    source: string,
    edge: number,
    border: number,
    step: -1 | 1,
    removals: readonly TextEdit[],
): boolean {
    const character = source.charAt(edge);
    if (SPACE.test(character)) return true;
    let outside = step === -1 ? border - 1 : border;
    while (removals.some(({ from, to }) => from <= outside && outside < to)) {
        outside += step;
    }
    const neighbour = source.charAt(outside);
    return (
        PUNCTUATION.test(character) &&
        neighbour !== '' &&
        !SPACE.test(neighbour) &&
        !PUNCTUATION.test(neighbour)
    );
}

function isWithin(inner: TextSelection, outer: TextSelection): boolean {
    return outer.from <= inner.from && inner.to <= outer.to;
}

function lineAt(text: string, start: number): string {
    return text.slice(start, lineEnd(text, start));
}

function overlap(a: TextSelection, b: TextSelection): TextSelection {
    return { from: Math.max(a.from, b.from), to: Math.min(a.to, b.to) };
}

function rangePlan(
    text: string,
    selection: TextSelection,
    marker: EmphasisMarker,
): EditPlan {
    const block = blockAround(text, selection);
    const source = text.slice(block.from, block.to);
    const region = regionOf(source, marker);
    const wanted = {
        from: selection.from - block.from,
        to: selection.to - block.from,
    };
    const parts = region.parts
        .map((part) => trimmed(source, overlap(part, wanted), region.skipped))
        .filter(({ from, to }) => WORD.test(source.slice(from, to)))
        .map((part) => widened(part, region.crossable));
    if (parts.length === 0) return { edits: [], selection };
    const isRemoving = parts.every((part) =>
        region.spans.some((span) => isWithin(part, inside(span))),
    );
    const cleared = new Set<Span>();
    const added: TextSelection[] = [];
    for (const part of parts) {
        const touched = region.spans.filter(
            ({ close, open }) => open.from <= part.to && part.from <= close.to,
        );
        for (const span of touched) cleared.add(span);
        if (isRemoving) {
            for (const span of touched) {
                const { from, to } = inside(span);
                added.push({ from, to: part.from }, { from: part.to, to });
            }
        } else {
            added.push({
                from: Math.min(
                    part.from,
                    ...touched.map(({ open }) => open.to),
                ),
                to: Math.max(
                    part.to,
                    ...touched.map(({ close }) => close.from),
                ),
            });
        }
    }
    const removals = [...cleared].flatMap((span) => clear(span, 0));
    const insertions = added
        .map((part) => trimmed(source, part, region.skipped))
        .map((part) => closable(source, part, removals))
        .filter(({ from, to }) => from < to)
        .flatMap(({ from, to }) => [
            insertion(from, marker),
            insertion(to, marker),
        ]);
    const edits = withoutPairs(source, removals, insertions);
    const start = parts[0]?.from ?? wanted.from;
    const end = parts.at(-1)?.to ?? wanted.to;
    return {
        edits: edits.map((edit) => ({
            ...edit,
            from: edit.from + block.from,
            to: edit.to + block.from,
        })),
        selection: {
            from:
                block.from +
                start +
                shift(
                    edits.filter(({ from }) => from <= start),
                    start,
                ),
            to:
                block.from +
                end +
                shift(
                    edits.filter(({ from }) => from < end),
                    end,
                ),
        },
    };
}

function regionOf(source: string, marker: EmphasisMarker): Region {
    const crossable: TextSelection[] = [];
    const parts: TextSelection[] = [];
    const skipped: TextSelection[] = [];
    const spans: Span[] = [];
    markdownLanguage.parser.parse(source).iterate({
        enter: ({ from, name, node, to }) => {
            if (TEXT_NODE.test(name)) parts.push({ from, to });
            if (SKIPPED_NODE.test(name)) skipped.push({ from, to });
            if (MARKER_BY_NODE.get(name) === marker) {
                const { firstChild, lastChild } = node;
                if (firstChild && lastChild) {
                    spans.push({
                        close: { from: lastChild.from, to: lastChild.to },
                        open: { from: firstChild.from, to: firstChild.to },
                    });
                }
            } else if (CROSSABLE_NODE.test(name)) {
                crossable.push({ from, to });
            }
        },
    });
    return { crossable, parts, skipped, spans };
}

function shift(edits: readonly TextEdit[], position: number): number {
    let moved = 0;
    for (const { from, insert, to } of edits) {
        moved += insert.length - (Math.min(to, position) - from);
    }
    return moved;
}

function trimmed(
    source: string,
    part: TextSelection,
    skipped: readonly TextSelection[],
): TextSelection {
    let { from, to } = part;
    for (;;) {
        const start = from;
        const end = to;
        while (from < to && SPACE.test(source.charAt(from))) from += 1;
        while (from < to && SPACE.test(source.charAt(to - 1))) to -= 1;
        for (const skip of skipped) {
            if (skip.from <= from && from < skip.to) from = skip.to;
            if (skip.from < to && to <= skip.to) to = skip.from;
        }
        if (from >= to || (from === start && to === end)) return { from, to };
    }
}

function widened(
    part: TextSelection,
    crossable: readonly TextSelection[],
): TextSelection {
    let { from, to } = part;
    for (const node of crossable) {
        const isCrossed =
            node.from < to &&
            from < node.to &&
            !isWithin({ from, to }, node) &&
            !isWithin(node, { from, to });
        if (!isCrossed) {
            continue;
        }

        from = Math.min(from, node.from);
        to = Math.max(to, node.to);
    }
    return { from, to };
}

function withoutPairs(
    source: string,
    removals: readonly TextEdit[],
    insertions: readonly TextEdit[],
): TextEdit[] {
    const isUndone = (removal: TextEdit, { from, insert }: TextEdit) =>
        (removal.from === from || removal.to === from) &&
        source.slice(removal.from, removal.to) === insert;
    return [
        ...removals.filter((removal) =>
            insertions.every((insertion) => !isUndone(removal, insertion)),
        ),
        ...insertions.filter((insertion) =>
            removals.every((removal) => !isUndone(removal, insertion)),
        ),
    ].toSorted((a, b) => a.from - b.from);
}

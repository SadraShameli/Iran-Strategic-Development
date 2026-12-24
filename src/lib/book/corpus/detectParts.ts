import { snippet } from '~/lib/book/corpus/signals';
import { parsePersianOrdinal } from '~/lib/book/labels';
import {
    countWords,
    type MarkdownBlock,
    MarkupKind,
    parseMarkdownBlocks,
} from '~/lib/book/markdown';
import { toAsciiDigits } from '~/lib/book/persian';
import { BlockKind } from '~/lib/book/snapshot';

export interface DocumentPart {
    readonly end: number;
    readonly start: number;
    readonly title: string;
    readonly words: number;
}

interface Boundary {
    readonly line: number;
    readonly title: null | string;
}

interface Segment {
    readonly end: number;
    readonly start: number;
    readonly titles: readonly string[];
    readonly words: number;
}

interface SeriesPosition {
    readonly number: number;
    readonly token: string;
}

const SEPARATOR = '---';
const SERIES_TITLE = /^(بخش|مرحله|خوشه)\s+(\S+)/u;
const SECTION_NUMBER = /^([0-9۰-۹]+)[.)]\s/u;
const LEADING_DIGITS = /^[0-9۰-۹]+/u;
const ZERO_WORD = 'صفر';
const SECTION_SERIES = 'section';
const MIN_PART_WORDS = 30;
const TITLE_LENGTH = 60;
const TITLE_JOINER = ' · ';

class SeriesTracker {
    private readonly positions = new Map<string, SeriesPosition>();

    isRestart(series: string, position: SeriesPosition): boolean {
        const previous = this.positions.get(series);
        return (
            previous !== undefined &&
            (position.number < previous.number ||
                (position.number === previous.number &&
                    position.token === previous.token))
        );
    }

    record(series: string, position: SeriesPosition): void {
        this.positions.set(series, position);
    }

    reset(): void {
        this.positions.clear();
    }
}

export function detectParts(body: string): DocumentPart[] {
    const blocks = parseMarkdownBlocks(body);
    const segments = segmentsOf(blocks, boundariesOf(blocks));
    return mergeShortSegments(segments).map((segment) => ({
        end: segment.end,
        start: segment.start,
        title: snippet(segment.titles.join(TITLE_JOINER), TITLE_LENGTH),
        words: segment.words,
    }));
}

function boundariesOf(blocks: readonly MarkdownBlock[]): Boundary[] {
    const tracker = new SeriesTracker();
    const boundaries: Boundary[] = [];
    for (const block of blocks) {
        if (isSeparator(block)) {
            boundaries.push({ line: block.line, title: null });
            tracker.reset();
            continue;
        }
        if (block.kind !== BlockKind.Heading) continue;
        const series = seriesOf(block);
        if (series === null) {
            if (block.level === 1) {
                boundaries.push({ line: block.line, title: block.text });
                tracker.reset();
            }
            continue;
        }
        if (tracker.isRestart(series.name, series.position)) {
            boundaries.push({ line: block.line, title: block.text });
            tracker.reset();
        }
        tracker.record(series.name, series.position);
    }
    return boundaries;
}

function isSeparator(block: MarkdownBlock): boolean {
    return (
        block.kind === MarkupKind.ThematicBreak && block.source === SEPARATOR
    );
}

function mergeShortSegments(segments: readonly Segment[]): Segment[] {
    const merged: Segment[] = [];
    let pending: null | Segment = null;
    for (const segment of segments) {
        const combined: Segment =
            pending === null
                ? segment
                : {
                      end: segment.end,
                      start: pending.start,
                      titles: unique([...pending.titles, ...segment.titles]),
                      words: pending.words + segment.words,
                  };
        if (combined.words < MIN_PART_WORDS) {
            pending = combined;
        } else {
            merged.push(combined);
            pending = null;
        }
    }
    const previous = merged.pop();
    if (pending === null) {
        if (previous !== undefined) merged.push(previous);
    } else if (previous === undefined) {
        merged.push(pending);
    } else {
        merged.push({
            ...previous,
            end: pending.end,
            words: previous.words + pending.words,
        });
    }
    return merged;
}

function numberOf(token: string): null | number {
    if (token === ZERO_WORD) return 0;
    const ordinal = parsePersianOrdinal(token);
    if (ordinal !== null) return ordinal;
    const digits = LEADING_DIGITS.exec(token)?.[0];
    return digits === undefined ? null : Number(toAsciiDigits(digits));
}

function segmentsOf(
    blocks: readonly MarkdownBlock[],
    boundaries: readonly Boundary[],
): Segment[] {
    const lastLine = blocks.at(-1)?.endLine;
    if (lastLine === undefined) return [];
    const starts: Boundary[] =
        boundaries[0]?.line === 1
            ? [...boundaries]
            : [{ line: 1, title: null }, ...boundaries];
    return starts.map((boundary, index) => {
        const nextStart = starts[index + 1]?.line ?? lastLine + 1;
        const inside = blocks.filter(
            (block) => block.line >= boundary.line && block.line < nextStart,
        );
        const title = boundary.title ?? titleOf(inside);
        return {
            end: inside.at(-1)?.endLine ?? boundary.line,
            start: boundary.line,
            titles: title === null ? [] : [title],
            words: inside
                .filter((block) => block.kind !== BlockKind.Heading)
                .reduce((sum, block) => sum + countWords(block.text), 0),
        };
    });
}

function seriesOf(
    heading: MarkdownBlock,
): null | { readonly name: string; readonly position: SeriesPosition } {
    if (heading.level === 1) {
        const [, name, token] = SERIES_TITLE.exec(heading.text) ?? [];
        const number = token === undefined ? null : numberOf(token);
        return name === undefined || token === undefined || number === null
            ? null
            : { name, position: { number, token } };
    }
    if (heading.level === 2) {
        const token = SECTION_NUMBER.exec(heading.text)?.[1];
        return token === undefined
            ? null
            : {
                  name: SECTION_SERIES,
                  position: { number: Number(toAsciiDigits(token)), token },
              };
    }
    return null;
}

function titleOf(blocks: readonly MarkdownBlock[]): null | string {
    const heading = blocks.find((block) => block.kind === BlockKind.Heading);
    return heading === undefined
        ? (blocks.find((block) => block.text !== '')?.text ?? null)
        : heading.text;
}

function unique(values: readonly string[]): string[] {
    return [...new Set(values)];
}

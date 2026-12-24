import { toAsciiDigits } from '~/lib/book/persian';

export enum SelectorKind {
    Chapter = 'chapter',
    Note = 'note',
    Pages = 'pages',
}

export type BookSelector =
    | { readonly chapter: number; readonly kind: SelectorKind.Chapter }
    | { readonly kind: SelectorKind.Note; readonly note: number }
    | { readonly kind: SelectorKind.Pages; readonly range: PageRange };

export interface PageMap {
    chapterNumbers(): number[];
    chapterPages(chapter: number): null | PageRange;
    noteNumbers(): number[];
    notePages(note: number): null | PageRange;
    readonly pageCount: number;
}

export class PageRange {
    constructor(
        readonly start: number,
        readonly end: number,
    ) {
        if (
            !Number.isSafeInteger(start) ||
            !Number.isSafeInteger(end) ||
            start < 1 ||
            end < start
        ) {
            throw new RangeError(`${start}-${end} is not a page range`);
        }
    }

    get length(): number {
        return this.end - this.start + 1;
    }

    contains(page: number): boolean {
        return page >= this.start && page <= this.end;
    }

    toString(): string {
        return this.start === this.end
            ? String(this.start)
            : `${this.start}-${this.end}`;
    }
}

const PAGE_NUMBER = /^\d+$/u;
const SHORTEST_RANGE = 3;
const PAGE_RANGE = /^(\d+)(?:\s*[–—-]\s*(\d+))?$/u;

export function exportFileName(selector: BookSelector): string {
    switch (selector.kind) {
        case SelectorKind.Chapter: {
            return `book-ch${twoDigits(selector.chapter)}.pdf`;
        }
        case SelectorKind.Note: {
            return `book-note-${twoDigits(selector.note)}.pdf`;
        }
        case SelectorKind.Pages: {
            return `book-p${selector.range.toString()}.pdf`;
        }
    }
}

export function parseChapterNumber(text: string): null | number {
    const ascii = toAsciiDigits(text.trim());
    return PAGE_NUMBER.test(ascii) ? Number(ascii) : null;
}

export function parsePageNumber(text: string): null | number {
    return positiveNumber(text);
}

export function parsePageRange(text: string): null | PageRange {
    const match = PAGE_RANGE.exec(toAsciiDigits(text.trim()));
    if (match === null) return null;
    const start = Number(match[1]);
    const end = match[2] === undefined ? start : Number(match[2]);
    return start >= 1 && end >= start ? new PageRange(start, end) : null;
}

export function resolveSelector(
    selector: BookSelector,
    book: PageMap,
): PageRange {
    switch (selector.kind) {
        case SelectorKind.Chapter: {
            return existing(
                book.chapterPages(selector.chapter),
                'chapter',
                selector.chapter,
                book.chapterNumbers(),
            );
        }
        case SelectorKind.Note: {
            return existing(
                book.notePages(selector.note),
                'note',
                selector.note,
                book.noteNumbers(),
            );
        }
        case SelectorKind.Pages: {
            return withinBook(selector.range, book);
        }
    }
}

function existing(
    pages: null | PageRange,
    kind: string,
    number: number,
    numbers: readonly number[],
): PageRange {
    if (pages !== null) return pages;
    const inventory =
        numbers.length === 0 ? `no ${kind}s` : `${kind}s ${listOf(numbers)}`;
    throw new Error(
        `There is no ${kind} ${number}; the book has ${inventory}.`,
    );
}

function listOf(numbers: readonly number[]): string {
    const parts = runsOf(numbers).flatMap((run) =>
        run.length >= SHORTEST_RANGE
            ? `${run[0] ?? ''}–${run.at(-1) ?? ''}`
            : run.map(String),
    );
    return parts.length <= 1
        ? parts.join('')
        : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1) ?? ''}`;
}

function positiveNumber(text: string): null | number {
    const ascii = toAsciiDigits(text.trim());
    if (!PAGE_NUMBER.test(ascii)) return null;
    const number = Number(ascii);
    return number >= 1 ? number : null;
}

function runsOf(numbers: readonly number[]): number[][] {
    const runs: number[][] = [];
    for (const number of numbers) {
        const run = runs.at(-1);
        if (run?.at(-1) === number - 1) run.push(number);
        else runs.push([number]);
    }
    return runs;
}

function twoDigits(number: number): string {
    return String(number).padStart(2, '0');
}

function withinBook(range: PageRange, book: PageMap): PageRange {
    if (range.end > book.pageCount) {
        throw new Error(
            `Page ${range.end} does not exist; the book has ${book.pageCount} pages.`,
        );
    }
    return range;
}

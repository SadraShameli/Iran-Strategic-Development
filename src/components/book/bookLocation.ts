import {
    type BookLeaf,
    type BookScope,
    leafEntry,
} from '~/lib/book/editing/bookStructure';
import { parseWholeNumber } from '~/lib/book/editing/wholeNumber';
import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';

export enum BookParam {
    Chapter = 'chapter',
    Mode = 'mode',
    Note = 'note',
    Page = 'page',
    Query = 'q',
}

const BOOK_PATH = '/book';

export interface BookRequest {
    readonly chapter: null | number;
    readonly mode: null | string;
    readonly note: null | number;
    readonly page: null | number;
    readonly query: null | string;
}

export interface ChapterSteps {
    readonly next: null | number;
    readonly previous: null | number;
}

interface ParamReader {
    get(name: string): null | string;
}

export function bookHref(request: Partial<BookRequest>): string {
    const params = new URLSearchParams();
    setNumber(params, BookParam.Page, request.page);
    setNumber(params, BookParam.Chapter, request.chapter);
    setNumber(params, BookParam.Note, request.note);
    if (request.query) params.set(BookParam.Query, request.query);
    if (request.mode) params.set(BookParam.Mode, request.mode);
    const search = params.toString();
    return search ? `${BOOK_PATH}?${search}` : BOOK_PATH;
}

export function chapterSteps(
    leaves: readonly BookLeaf[],
    page: number,
): ChapterSteps {
    const starts = [
        ...new Set(leaves.map((leaf) => leafEntry(leaf).pages.start)),
    ].toSorted((a, b) => a - b);
    const next = starts.find((start) => start > page) ?? null;
    const previous = starts.findLast((start) => start < page) ?? null;
    return { next, previous };
}

export function isUnknownPlace(
    params: ParamReader,
    source: Pick<BookSnapshot, 'book' | 'chapters' | 'notes'>,
): boolean {
    const isUnknown = (
        name: BookParam,
        isInBook: (number: number) => boolean,
    ) => {
        const text = nonBlank(params.get(name));
        const number = parseWholeNumber(text);
        return text !== null && (number === null || !isInBook(number));
    };
    return (
        isUnknown(
            BookParam.Page,
            (page) => page > 0 && page <= source.book.pageCount,
        ) ||
        isUnknown(BookParam.Chapter, (chapter) =>
            source.chapters.some(({ number }) => number === chapter),
        ) ||
        isUnknown(BookParam.Note, (note) =>
            source.notes.some(({ number }) => number === note),
        )
    );
}

export function pageHref(href: string, page: number): string {
    const url = new URL(href);
    url.searchParams.set(BookParam.Page, String(page));
    url.searchParams.delete(BookParam.Chapter);
    url.searchParams.delete(BookParam.Note);
    return `${url.pathname}?${url.searchParams.toString()}`;
}

export function parseBookRequest(params: ParamReader): BookRequest {
    const chapter = parseWholeNumber(params.get(BookParam.Chapter));
    const note = parseWholeNumber(params.get(BookParam.Note));
    const page = parseWholeNumber(params.get(BookParam.Page));
    return {
        chapter,
        mode: nonBlank(params.get(BookParam.Mode)),
        note: note === 0 ? null : note,
        page: page === 0 ? null : page,
        query: nonBlank(params.get(BookParam.Query)),
    };
}

export function parsePageInput(text: string, pageCount: number): null | number {
    const page = parseWholeNumber(text);
    return page !== null && page > 0 && page <= pageCount ? page : null;
}

export function pdfUrl(id: string): string {
    return `/api/book/pdf/${id}`;
}

export function plainPageHref(href: string, page: number): string {
    const { pathname } = new URL(href);
    return `${pathname}?${BookParam.Page}=${String(page)}`;
}

export function resolveRequestedPage(
    request: Pick<BookRequest, 'chapter' | 'note' | 'page'>,
    source: Pick<BookSnapshot, 'book' | 'chapters' | 'notes'>,
): null | number {
    if (request.page !== null) {
        return Math.min(request.page, Math.max(1, source.book.pageCount));
    }
    if (request.chapter !== null) {
        const chapter = source.chapters.find(
            ({ number }) => number === request.chapter,
        );
        return chapter?.pages.start ?? null;
    }
    if (request.note !== null) {
        const note = source.notes.find(({ number }) => number === request.note);
        return note?.pages.start ?? null;
    }
    return null;
}

export function scopeHref(scope: BookScope): string {
    return bookHref(
        scope.kind === EntryKind.Chapter
            ? { chapter: scope.number }
            : { note: scope.number },
    );
}

export function startPage(
    request: BookRequest,
    source: Pick<BookSnapshot, 'book' | 'chapters' | 'notes'>,
    rememberedPage: null | number,
): null | number {
    const requested = resolveRequestedPage(request, source);
    return requested !== null || rememberedPage === null || !isBare(request)
        ? requested
        : Math.min(rememberedPage, Math.max(1, source.book.pageCount));
}

function isBare(request: BookRequest): boolean {
    return (
        request.chapter === null &&
        request.note === null &&
        request.page === null &&
        request.query === null
    );
}

function nonBlank(value: null | string): null | string {
    const trimmed = value?.trim() ?? '';
    return trimmed === '' ? null : trimmed;
}

function setNumber(
    params: URLSearchParams,
    name: BookParam,
    value: null | number | undefined,
): void {
    if (value !== null && value !== undefined) params.set(name, String(value));
}

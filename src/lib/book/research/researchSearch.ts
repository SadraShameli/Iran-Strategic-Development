import type { DocumentKind } from '~/lib/book/corpus/enums';
import type { ResearchText } from '~/lib/book/research/researchText';
import type { SnippetSegment, TextRange } from '~/lib/book/search/snippets';

import { compareText } from '~/lib/book/compareText';
import { LINE_END } from '~/lib/book/research/researchText';
import { snippetOf } from '~/lib/book/research/shownText';
import {
    type MatchMode,
    PersianPattern,
} from '~/lib/book/search/PersianPattern';

export interface ResearchHit {
    readonly line: number;
    readonly snippet: readonly SnippetSegment[];
}

export interface ResearchMatches {
    readonly hits: readonly ResearchHit[];
    readonly id: string;
    readonly kind: DocumentKind;
    readonly lineCount: number;
    readonly matchCount: number;
    readonly title: string;
}

export interface ResearchSearchRequest {
    readonly after?: number;
    readonly id?: string;
    readonly limit: number;
    readonly mode: MatchMode;
    readonly query: string;
}

export interface ResearchSearchResult {
    readonly documents: readonly ResearchMatches[];
    readonly isComplete: boolean;
    readonly matchCount: number;
}

export class ResearchScan {
    readonly #expression: null | RegExp;
    readonly #found: ResearchMatches[] = [];
    #next = 0;
    readonly #texts: readonly ResearchText[];

    constructor(
        texts: readonly ResearchText[],
        private readonly request: ResearchSearchRequest,
    ) {
        const { id, mode, query } = request;
        this.#expression =
            PersianPattern.compile(query, mode)?.toRegExp() ?? null;
        this.#texts =
            id === undefined ? texts : texts.filter((text) => text.id === id);
    }

    get isComplete(): boolean {
        return this.#expression === null || this.#next >= this.#texts.length;
    }

    result(): ResearchSearchResult {
        return {
            documents: this.#found.toSorted(
                (a, b) =>
                    b.matchCount - a.matchCount || compareText(a.id, b.id),
            ),
            isComplete: this.isComplete,
            matchCount: this.#found.reduce(
                (sum, { matchCount }) => sum + matchCount,
                0,
            ),
        };
    }

    scanNext(): void {
        const source = this.#texts[this.#next];
        if (source === undefined || this.#expression === null) return;
        this.#next += 1;
        const matches = matchesOf(source, this.#expression, this.request);
        if (matches.matchCount > 0) this.#found.push(matches);
    }
}

function endOfLine(text: string, start: number): number {
    const end = text.indexOf(LINE_END, start);
    return end === -1 ? text.length : end;
}

function matchesOf(
    { id, kind, lineNumbers, text, title }: ResearchText,
    expression: RegExp,
    { after = 0, limit }: ResearchSearchRequest,
): ResearchMatches {
    const hits: ResearchHit[] = [];
    let matchCount = 0;
    let lineCount = 0;
    let index = 0;
    let lineStart = 0;
    let match = nextMatch(expression, text, 0);
    while (match !== null) {
        let lineEnd = endOfLine(text, lineStart);
        while (lineEnd <= match.start) {
            lineStart = lineEnd + 1;
            lineEnd = endOfLine(text, lineStart);
            index += 1;
        }
        const line = lineNumbers[index] ?? 0;
        const isShown = line > after && hits.length < limit;
        const ranges: TextRange[] = [];
        lineCount += 1;
        while (match !== null && match.start < lineEnd) {
            matchCount += 1;
            if (isShown) {
                ranges.push({
                    end: match.end - lineStart,
                    start: match.start - lineStart,
                });
            }
            match = nextMatch(expression, text, match.end);
        }
        if (isShown) {
            hits.push({
                line,
                snippet: snippetOf(text.slice(lineStart, lineEnd), ranges),
            });
        }
    }
    return { hits, id, kind, lineCount, matchCount, title };
}

function nextMatch(
    expression: RegExp,
    text: string,
    from: number,
): null | TextRange {
    expression.lastIndex = from;
    const match = expression.exec(text);
    return match === null
        ? null
        : { end: match.index + match[0].length, start: match.index };
}

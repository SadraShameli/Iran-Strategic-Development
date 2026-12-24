import type { DocumentKind } from '~/lib/book/corpus/enums';
import type { ResearchText } from '~/lib/book/research/researchDocument';
import type { SnippetSegment, TextRange } from '~/lib/book/search/snippets';

import { compareText } from '~/lib/book/compareText';
import { snippetOf } from '~/lib/book/research/researchSnippet';
import {
    type MatchMode,
    PersianPattern,
} from '~/lib/book/search/PersianPattern';

export interface ResearchMatches {
    readonly hits: readonly ResearchHit[];
    readonly id: string;
    readonly kind: DocumentKind;
    readonly matchCount: number;
    readonly title: string;
}

export interface ResearchSearchRequest {
    readonly kind?: DocumentKind;
    readonly limit: number;
    readonly mode: MatchMode;
    readonly query: string;
}

export interface ResearchSearchResult {
    readonly documents: readonly ResearchMatches[];
    readonly isComplete: boolean;
    readonly matchCount: number;
}

interface LineMatches {
    readonly number: number;
    readonly ranges: TextRange[];
    readonly text: string;
}

interface ResearchHit {
    readonly line: number;
    readonly snippet: readonly SnippetSegment[];
}

interface Scan {
    readonly isStopped: boolean;
    readonly lines: readonly LineMatches[];
    readonly matchCount: number;
    readonly source: ResearchText;
}

export const MAX_HITS_PER_DOCUMENT = 20;
const STOP_CHECK_INTERVAL = 1024;

export function searchResearch(
    texts: readonly ResearchText[],
    request: ResearchSearchRequest,
    shouldStop: () => boolean = () => false,
): ResearchSearchResult {
    const pattern = PersianPattern.compile(request.query, request.mode);
    if (pattern === null)
        return { documents: [], isComplete: true, matchCount: 0 };
    const expression = pattern.toRegExp();
    const scans: Scan[] = [];
    let isComplete = true;
    for (const source of texts) {
        if (shouldStop()) {
            isComplete = false;
            break;
        }
        if (request.kind !== undefined && source.kind !== request.kind)
            continue;
        const scan = scanned(source, expression, shouldStop);
        if (scan.matchCount > 0) scans.push(scan);
        if (scan.isStopped) {
            isComplete = false;
            break;
        }
    }
    let remaining = request.limit;
    const documents = scans
        .toSorted(
            (a, b) =>
                b.matchCount - a.matchCount ||
                compareText(a.source.id, b.source.id),
        )
        .map(({ lines, matchCount, source }) => {
            const shown = lines.slice(0, Math.max(0, remaining));
            remaining -= shown.length;
            return {
                hits: shown.map((line) => ({
                    line: line.number,
                    snippet: snippetOf(line.text, line.ranges),
                })),
                id: source.id,
                kind: source.kind,
                matchCount,
                title: source.title,
            };
        });
    return {
        documents,
        isComplete,
        matchCount: scans.reduce((sum, scan) => sum + scan.matchCount, 0),
    };
}

function scanned(
    source: ResearchText,
    expression: RegExp,
    shouldStop: () => boolean,
): Scan {
    const { text } = source;
    const lines: LineMatches[] = [];
    let matchCount = 0;
    let lineNumber = source.bodyStartLine;
    let lineStart = source.bodyOffset;
    let isFull = false;
    expression.lastIndex = source.bodyOffset;
    for (
        let match = expression.exec(text);
        match !== null;
        match = expression.exec(text)
    ) {
        if (match[0] === '') {
            expression.lastIndex += 1;
            continue;
        }
        matchCount += 1;
        if (matchCount % STOP_CHECK_INTERVAL === 0 && shouldStop()) {
            return { isStopped: true, lines, matchCount, source };
        }
        if (isFull) continue;
        for (
            let newline = text.indexOf('\n', lineStart);
            newline !== -1 && newline < match.index;
            newline = text.indexOf('\n', lineStart)
        ) {
            lineNumber += 1;
            lineStart = newline + 1;
        }
        const range = {
            end: match.index + match[0].length - lineStart,
            start: match.index - lineStart,
        };
        const last = lines.at(-1);
        if (last?.number === lineNumber) {
            last.ranges.push(range);
        } else if (lines.length < MAX_HITS_PER_DOCUMENT) {
            const lineEnd = text.indexOf('\n', match.index);
            lines.push({
                number: lineNumber,
                ranges: [range],
                text: text.slice(
                    lineStart,
                    lineEnd === -1 ? text.length : lineEnd,
                ),
            });
        } else {
            isFull = true;
        }
    }
    return { isStopped: false, lines, matchCount, source };
}

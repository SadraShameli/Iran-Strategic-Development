import {
    type MatchMode,
    PersianPattern,
} from '~/lib/book/search/PersianPattern';
import {
    matchRanges,
    type SnippetSegment,
    snippetSegments,
} from '~/lib/book/search/snippets';
import {
    BlockKind,
    type PageSpan,
    type SnapshotBlock,
} from '~/lib/book/snapshot';

export type { SnippetSegment } from '~/lib/book/search/snippets';

export interface SearchHit {
    readonly blockId: string;
    readonly chapter: null | number;
    readonly kind: BlockKind;
    readonly matchCount: number;
    readonly note: null | number;
    readonly pages: PageSpan;
    readonly score: number;
    readonly snippet: readonly SnippetSegment[];
}

export interface SearchRequest {
    readonly chapter?: number;
    readonly kind?: BlockKind;
    readonly limit: number;
    readonly mode: MatchMode;
    readonly query: string;
}

export interface SearchResult {
    readonly hits: readonly SearchHit[];
    readonly total: number;
}

interface Candidate {
    readonly block: SnapshotBlock;
    readonly matchCount: number;
    readonly order: number;
}

export class BookSearch {
    constructor(private readonly blocks: readonly SnapshotBlock[]) {}

    search(request: SearchRequest): SearchResult {
        const pattern = PersianPattern.compile(request.query, request.mode);
        if (pattern === null) return { hits: [], total: 0 };
        const expression = pattern.toRegExp();
        const candidates: Candidate[] = [];
        for (const [order, block] of this.blocks.entries()) {
            if (!isWanted(block, request)) continue;
            const matchCount = countMatches(expression, block.text);
            if (matchCount > 0) candidates.push({ block, matchCount, order });
        }
        return {
            hits: candidates
                .toSorted(byRank)
                .slice(0, request.limit)
                .map((candidate) => hitOf(candidate, expression)),
            total: candidates.length,
        };
    }
}

function byRank(first: Candidate, second: Candidate): number {
    return (
        headingWeight(second.block) - headingWeight(first.block) ||
        second.matchCount - first.matchCount ||
        first.order - second.order
    );
}

function countMatches(expression: RegExp, text: string): number {
    expression.lastIndex = 0;
    let count = 0;
    while (expression.exec(text) !== null) count += 1;
    return count;
}

function headingWeight(block: SnapshotBlock): number {
    return block.kind === BlockKind.Heading ? 1 : 0;
}

function hitOf(
    { block, matchCount }: Candidate,
    expression: RegExp,
): SearchHit {
    return {
        blockId: block.id,
        chapter: block.chapter,
        kind: block.kind,
        matchCount,
        note: block.note,
        pages: block.pages,
        score: headingWeight(block) + matchCount / (matchCount + 1),
        snippet: snippetSegments(
            block.text,
            matchRanges(expression, block.text),
        ),
    };
}

function isWanted(block: SnapshotBlock, request: SearchRequest): boolean {
    return (
        (request.chapter === undefined || block.chapter === request.chapter) &&
        (request.kind === undefined || block.kind === request.kind)
    );
}

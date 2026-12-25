import type { ResearchLayout } from '~/lib/book/research/researchLayout';

import { shownLines } from '~/lib/book/research/shownText';
import { matchRanges } from '~/lib/book/search/snippets';

export interface ResearchMatch {
    readonly anchor: number;
    readonly line: number;
    readonly order: number;
}

export function matchesIn(
    layout: ResearchLayout,
    expression: RegExp,
): ResearchMatch[] {
    const matches: ResearchMatch[] = [];
    const groups = layout.chunks.flatMap((chunk) => chunk.groups);
    for (const group of groups) {
        for (const { anchor, line, text } of shownLines(group)) {
            const last = matches.at(-1);
            const first = last?.anchor === anchor ? last.order + 1 : 0;
            const count = matchRanges(expression, text).length;
            for (let index = 0; index < count; index += 1) {
                matches.push({ anchor, line, order: first + index });
            }
        }
    }
    return matches;
}

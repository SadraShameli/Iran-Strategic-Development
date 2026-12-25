import type { DocumentKind } from '~/lib/book/corpus/enums';

import { parseResearchDocument } from '~/lib/book/research/researchDocument';
import { readGroups } from '~/lib/book/research/researchLayout';
import { type ShownLine, shownLines } from '~/lib/book/research/shownText';

export interface ResearchText {
    readonly id: string;
    readonly kind: DocumentKind;
    readonly lineNumbers: Uint32Array;
    readonly text: string;
    readonly title: string;
}

export const LINE_END = '\u{E002}';

export function* readResearchText(
    id: string,
    source: string,
): Generator<undefined, ResearchText> {
    const { body, bodyStartLine, kind, title } = parseResearchDocument(
        id,
        source,
    );
    const lines: ShownLine[] = [];
    for (const group of readGroups(body, bodyStartLine)) {
        lines.push(
            ...shownLines(group).filter(({ text }) => text.trim() !== ''),
        );
        yield;
    }
    return {
        id,
        kind,
        lineNumbers: Uint32Array.from(lines, ({ line }) => line),
        text: lines.map(({ text }) => text).join(LINE_END),
        title,
    };
}

import type { ResearchDocument } from '~/lib/book/research/researchDocument';
import type {
    ResearchIndex,
    ResearchIndexEntry,
    ResearchKindGroup,
    ResearchPart,
} from '~/lib/book/research/researchIndex';
import type {
    ResearchHit,
    ResearchMatches,
    ResearchSearchResult,
} from '~/lib/book/research/researchSearch';
import type { SnippetSegment } from '~/lib/book/search/snippets';

import { DocumentKind } from '~/lib/book/corpus/enums';
import {
    type Guard,
    isCount,
    isFlag,
    isPosition,
    isText,
    listOf,
    oneOf,
    orNull,
    shape,
} from '~/lib/guards';

const isKind = oneOf(DocumentKind);

const isPart = shape<ResearchPart>({
    end: isPosition,
    start: isPosition,
    title: isText,
});

const isEntry = shape<ResearchIndexEntry>({
    file: isText,
    id: isText,
    kind: isKind,
    parts: listOf(isPart),
    title: isText,
    words: isCount,
});

const isKindGroup = shape<ResearchKindGroup>({
    documents: listOf(isEntry),
    kind: isKind,
    label: isText,
});

const isIndex = shape<ResearchIndex>({ kinds: listOf(isKindGroup) });

const isDocument = shape<ResearchDocument>({
    body: isText,
    bodyStartLine: isPosition,
    id: isText,
    kind: isKind,
    source: orNull(isText),
    title: isText,
});

const isHit = shape<ResearchHit>({
    line: isPosition,
    snippet: listOf(shape<SnippetSegment>({ match: isFlag, text: isText })),
});

const isMatches = shape<ResearchMatches>({
    hits: listOf(isHit),
    id: isText,
    kind: isKind,
    lineCount: isCount,
    matchCount: isCount,
    title: isText,
});

const isSearchResult = shape<ResearchSearchResult>({
    documents: listOf(isMatches),
    isComplete: isFlag,
    matchCount: isCount,
});

export const parseDocumentResponse = answerAs(isDocument);
export const parseIndexResponse = answerAs(isIndex);
export const parseSearchResponse = answerAs(isSearchResult);

function answerAs<T>(isAnswer: Guard<T>): (body: unknown) => null | T {
    return (body) => (isAnswer(body) ? body : null);
}

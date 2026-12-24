import {
    type SnippetSegment,
    snippetSegments,
    type TextRange,
} from '~/lib/book/search/snippets';

const LINE_MARKERS = /^(?:\s*(?:#{1,6}|>|[*+-]|\d{1,9}[).])(?=\s))+\s*/u;
const EMPHASIS = /\*\*|__/gu;
const WHITESPACE_RUN = /\s+/gu;

export function snippetOf(
    line: string,
    ranges: readonly TextRange[],
): SnippetSegment[] {
    return withoutMarkup(snippetSegments(line, ranges));
}

function withoutMarkup(segments: readonly SnippetSegment[]): SnippetSegment[] {
    const result: SnippetSegment[] = [];
    for (const [index, segment] of segments.entries()) {
        const text = segment.match
            ? segment.text
            : (index === 0
                  ? segment.text.replace(LINE_MARKERS, '')
                  : segment.text
              )
                  .replaceAll(EMPHASIS, '')
                  .replaceAll(WHITESPACE_RUN, ' ');
        if (text === '') continue;
        const last = result.at(-1);
        if (last === undefined || last.match || segment.match) {
            result.push({ match: segment.match, text });
        } else {
            result[result.length - 1] = {
                match: false,
                text: last.text + text,
            };
        }
    }
    return result;
}

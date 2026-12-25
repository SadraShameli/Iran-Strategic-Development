import {
    findNext,
    getSearchQuery,
    openSearchPanel,
    search,
    searchPanelOpen,
    SearchQuery,
    setSearchQuery as searchQueryChange,
} from '@codemirror/search';
import { type EditorState, type Extension } from '@codemirror/state';
import { type EditorView } from '@codemirror/view';

import { HALF_SPACE } from '~/lib/book/characters';
import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';

export interface TextMatches {
    readonly count: number;
    readonly current: null | number;
}

export interface TextQuery {
    readonly replacement: null | string;
    readonly words: string;
}

export const MOST_COUNTED = 5000;
const LONGEST_SELECTED_QUERY = 100;

export const textSearch: Extension = search({
    createPanel: () => {
        const dom = document.createElement('div');
        dom.hidden = true;
        return { dom, top: true };
    },
});

export function matchesIn(state: EditorState): null | TextMatches {
    const query = getSearchQuery(state);
    if (!searchPanelOpen(state) || !query.valid) return null;
    const { from, to } = state.selection.main;
    const cursor = query.getCursor(state);
    let count = 0;
    let current: null | number = null;
    for (
        let next = cursor.next();
        !next.done && count < MOST_COUNTED;
        next = cursor.next()
    ) {
        count += 1;
        if (next.value.from === from && next.value.to === to) current = count;
    }
    return { count, current };
}

export function openSearch(view: EditorView, last: TextQuery): string {
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to);
    const isQuery =
        selected.trim() !== '' &&
        selected.length <= LONGEST_SELECTED_QUERY &&
        !selected.includes('\n');
    const words = isQuery ? selected : last.words;
    openSearchPanel(view);
    searchFor(view, { ...last, words });
    return words;
}

export function searchFor(view: EditorView, query: TextQuery): void {
    view.dispatch({ effects: searchQueryChange.of(searchQuery(query)) });
}

export function searchWhileTyping(view: EditorView, query: TextQuery): void {
    searchFor(view, query);
    view.dispatch({
        selection: { anchor: view.state.selection.main.from },
    });
    findNext(view);
}

function isWholeWord(
    _: string,
    state: EditorState,
    from: number,
    to: number,
): boolean {
    return (
        state.sliceDoc(Math.max(0, from - HALF_SPACE.length), from) !==
            HALF_SPACE &&
        state.sliceDoc(to, to + HALF_SPACE.length) !== HALF_SPACE
    );
}

function searchQuery({ replacement, words }: TextQuery): SearchQuery {
    const isReplacing = replacement !== null;
    const pattern =
        words.trim() === ''
            ? null
            : PersianPattern.compile(
                  words,
                  isReplacing ? MatchMode.Exact : MatchMode.Substring,
              );
    return new SearchQuery({
        caseSensitive: isReplacing,
        literal: true,
        regexp: pattern !== null,
        replace: replacement?.replaceAll('$', '$$$$') ?? '',
        search: pattern?.toRegExp().source ?? '',
        wholeWord: isReplacing,
        ...(isReplacing && { test: isWholeWord }),
    });
}

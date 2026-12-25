'use client';

import type { EditorView } from '@codemirror/view';

import { undo } from '@codemirror/commands';
import {
    closeSearchPanel,
    findNext,
    findPrevious,
    replaceAll,
    replaceNext,
} from '@codemirror/search';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
    matchesIn,
    openSearch,
    searchFor,
    searchWhileTyping,
    type TextMatches,
    type TextQuery,
} from '~/components/editor/textSearch';
import { toast } from '~/components/ui/toast';
import { useFormat } from '~/lib/i18n/useFormat';

export interface TextSearch {
    readonly close: () => void;
    readonly find: (words: string) => void;
    readonly forget: () => void;
    readonly isOpen: boolean;
    readonly matches: null | TextMatches;
    readonly next: () => void;
    readonly opened: number;
    readonly previous: () => void;
    readonly query: TextQuery;
    readonly replace: () => void;
    readonly replaceAll: () => void;
    readonly replaceWith: (replacement: null | string) => void;
    readonly setMatches: (matches: null | TextMatches) => void;
    readonly start: () => void;
    readonly textChanged: () => void;
}

export function useTextSearch(view: EditorView | null): TextSearch {
    const format = useFormat();
    const t = useTranslations('editor.search');
    const [isOpen, setIsOpen] = useState(false);
    const [opened, setOpened] = useState(0);
    const [matches, setMatches] = useState<null | TextMatches>(null);
    const [query, setQuery] = useState<TextQuery>({
        replacement: null,
        words: '',
    });
    const undoOffer = useRef<null | number | string>(null);

    const textChanged = useCallback(() => {
        if (undoOffer.current === null) return;
        toast.dismiss(undoOffer.current);
        undoOffer.current = null;
    }, []);

    const forget = useCallback(() => {
        setIsOpen(false);
        setMatches(null);
    }, []);

    useEffect(() => {
        if (view === null) return;
        return () => {
            textChanged();
            forget();
        };
    }, [forget, textChanged, view]);

    const start = useCallback(() => {
        if (!view) return;
        const words = openSearch(view, query);
        setQuery({ ...query, words });
        setIsOpen(true);
        setOpened((count) => count + 1);
        setMatches(matchesIn(view.state));
    }, [query, view]);

    return {
        close: () => {
            if (!view) return;
            closeSearchPanel(view);
            view.focus();
        },
        find: (words) => {
            if (!view) return;
            const next = { ...query, words };
            setQuery(next);
            searchWhileTyping(view, next);
        },
        forget,
        isOpen,
        matches,
        next: () => {
            if (view) findNext(view);
        },
        opened,
        previous: () => {
            if (view) findPrevious(view);
        },
        query,
        replace: () => {
            if (view) replaceNext(view);
        },
        replaceAll: () => {
            const count = view ? (matchesIn(view.state)?.count ?? 0) : 0;
            if (!view || count === 0) return;
            replaceAll(view);
            undoOffer.current = toast.success(
                t('replaced', { count, total: format.count(count) }),
                {
                    action: {
                        label: t('undo'),
                        onClick: () => {
                            undo(view);
                        },
                    },
                },
            );
        },
        replaceWith: (replacement) => {
            if (!view) return;
            const next = { ...query, replacement };
            setQuery(next);
            searchFor(view, next);
        },
        setMatches,
        start,
        textChanged,
    };
}

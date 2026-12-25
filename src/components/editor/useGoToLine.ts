import type { EditorView } from '@codemirror/view';

import { useState } from 'react';

import { goToLine } from '~/components/editor/codemirror';

export interface GoToLine {
    readonly close: () => void;
    readonly forget: () => void;
    readonly goTo: (line: number) => void;
    readonly isOpen: boolean;
    readonly start: () => void;
}

export function useGoToLine(view: EditorView | null): GoToLine {
    const [isOpen, setIsOpen] = useState(false);
    const close = () => {
        setIsOpen(false);
        view?.focus();
    };
    return {
        close,
        forget: () => {
            setIsOpen(false);
        },
        goTo: (line) => {
            if (view) goToLine(view, line);
            close();
        },
        isOpen,
        start: () => {
            setIsOpen(true);
        },
    };
}

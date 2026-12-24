'use client';

import type { Text } from '@codemirror/state';

import { EditorView } from '@codemirror/view';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef } from 'react';

import { createEditorState, goToLine } from '~/components/editor/codemirror';
import { useFormat } from '~/lib/i18n/useFormat';

export interface CodeEditorProps {
    readonly initialLine: null | number;
    readonly onChange: (doc: Text) => void;
    readonly onCursor: (line: number, column: number) => void;
    readonly onReady: (view: EditorView | null) => void;
    readonly onSave: () => void;
    readonly onSearch: () => void;
    readonly onSearchChange: (isOpen: boolean, query: string) => void;
    readonly text: string;
}

export function CodeEditor({
    initialLine,
    onChange,
    onCursor,
    onReady,
    onSave,
    onSearch,
    onSearchChange,
    text,
}: CodeEditorProps) {
    const format = useFormat();
    const t = useTranslations('editor');
    const hostRef = useRef<HTMLDivElement>(null);
    const initialText = useRef(text);
    const language = useRef({ format, t });
    const firstLine = useRef(initialLine);
    const changed = useEffectEvent(onChange);
    const moved = useEffectEvent(onCursor);
    const ready = useEffectEvent(onReady);
    const saved = useEffectEvent(onSave);
    const searching = useEffectEvent(onSearch);
    const searched = useEffectEvent(onSearchChange);

    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;
        const view = new EditorView({
            parent: host,
            state: createEditorState(
                initialText.current,
                {
                    onChange: (doc) => {
                        changed(doc);
                    },
                    onCursor: (line, column) => {
                        moved(line, column);
                    },
                    onSave: () => {
                        saved();
                    },
                    onSearch: () => {
                        searching();
                    },
                    onSearchChange: (isOpen, query) => {
                        searched(isOpen, query);
                    },
                },
                language.current,
            ),
        });
        if (firstLine.current !== null) goToLine(view, firstLine.current);
        ready(view);
        return () => {
            ready(null);
            view.destroy();
        };
    }, []);

    return (
        <div
            className="h-full min-h-0 [&_.cm-editor]:h-full"
            data-slot="code-editor"
            dir="rtl"
            ref={hostRef}
        />
    );
}

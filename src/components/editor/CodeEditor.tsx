'use client';

import { EditorView } from '@codemirror/view';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef } from 'react';

import {
    createEditorState,
    type EditorCallbacks,
    EditorContent,
    goToLine,
} from '~/components/editor/codemirror';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';
import { useFormat } from '~/lib/i18n/useFormat';

export interface CodeEditorProps extends EditorCallbacks {
    readonly content: EditorContent;
    readonly initialLine: null | number;
    readonly onReady: (view: EditorView | null) => void;
    readonly text: string;
}

export function CodeEditor({
    content,
    initialLine,
    onReady,
    text,
    ...callbacks
}: CodeEditorProps) {
    const direction = useDirection();
    const format = useFormat();
    const t = useTranslations('editor');
    const hostRef = useRef<HTMLDivElement>(null);
    const initial = useRef({ content, initialLine, text });
    const language = useRef({ direction, format, t });
    const latest = useEffectEvent(() => callbacks);
    const ready = useEffectEvent(onReady);

    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;
        const { content, initialLine, text } = initial.current;
        const view = new EditorView({
            parent: host,
            state: createEditorState(
                text,
                {
                    onChange: (doc) => {
                        latest().onChange(doc);
                    },
                    onCursor: (line) => {
                        latest().onCursor(line);
                    },
                    onGoToLine: () => {
                        latest().onGoToLine();
                    },
                    onMatches: (matches) => {
                        latest().onMatches(matches);
                    },
                    onSave: () => {
                        latest().onSave();
                    },
                    onSearch: () => {
                        latest().onSearch();
                    },
                    onSearchClose: () => {
                        latest().onSearchClose();
                    },
                },
                language.current,
                content,
            ),
        });
        if (initialLine !== null) {
            goToLine(view, initialLine);
            view.focus();
        }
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
            dir={
                content === EditorContent.Chapter
                    ? TextDirection.RightToLeft
                    : TextDirection.LeftToRight
            }
            ref={hostRef}
        />
    );
}

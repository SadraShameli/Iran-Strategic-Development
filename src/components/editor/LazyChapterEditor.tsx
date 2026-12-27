'use client';

import dynamic from 'next/dynamic';

import type { ChapterEditorProps } from '~/components/editor/ChapterEditor';

import { OpeningEditor } from '~/components/editor/OpeningEditor';
import { FailedFile } from '~/components/editor/UnopenedFile';
import { retryPart } from '~/hooks/retryPart';
import { useLazyPart } from '~/hooks/useLazyPart';
import { LazyPart, PartState } from '~/lib/request/LazyPart';

export const chapterEditor = new LazyPart(async () => {
    const { HydratedEditor } =
        await import('~/components/editor/HydratedEditor');
    return HydratedEditor;
});

export const LazyChapterEditor = dynamic(
    async () => {
        try {
            const { HydratedEditor } =
                await import('~/components/editor/HydratedEditor');
            return HydratedEditor;
        } catch {
            return RetriedEditor;
        }
    },
    { loading: OpeningEditor },
);

function RetriedEditor(props: ChapterEditorProps) {
    const editor = useLazyPart(chapterEditor);
    if (editor.state === PartState.Ready) {
        const { part: Editor } = editor;
        return <Editor {...props} />;
    }
    if (editor.state === PartState.Loading) return <OpeningEditor />;
    return (
        <FailedFile
            failure={null}
            hasDraft={false}
            onRetry={() => {
                void retryPart(chapterEditor);
            }}
        />
    );
}

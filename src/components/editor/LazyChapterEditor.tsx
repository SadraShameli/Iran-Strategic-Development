'use client';

import dynamic from 'next/dynamic';

import { OpeningEditor } from '~/components/editor/OpeningEditor';
import { FailedFile } from '~/components/editor/UnopenedFile';

export const LazyChapterEditor = dynamic(
    async () => {
        try {
            const { ChapterEditor } =
                await import('~/components/editor/ChapterEditor');
            return ChapterEditor;
        } catch {
            return UnloadedEditor;
        }
    },
    { loading: OpeningEditor },
);

export async function preloadChapterEditor(): Promise<void> {
    try {
        await import('~/components/editor/ChapterEditor');
    } catch {}
}

function UnloadedEditor() {
    return (
        <FailedFile
            failure={null}
            hasDraft={false}
            onRetry={() => {
                globalThis.location.reload();
            }}
        />
    );
}

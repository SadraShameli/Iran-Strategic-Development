'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';

import { ChapterEditor } from '~/components/editor/ChapterEditor';
import { FilePicker } from '~/components/editor/FilePicker';
import { parseEditRequest } from '~/lib/book/editing/editTargets';

export function EditorView() {
    const params = useSearchParams();
    const request = useMemo(() => parseEditRequest(params), [params]);

    if (request.file === null) return <FilePicker />;
    return (
        <ChapterEditor
            file={request.file}
            key={request.file}
            line={request.line}
        />
    );
}

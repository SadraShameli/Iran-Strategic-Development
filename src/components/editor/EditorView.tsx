'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';

import { FilePicker } from '~/components/editor/FilePicker';
import { LazyChapterEditor } from '~/components/editor/LazyChapterEditor';
import { MissingFile } from '~/components/editor/UnopenedFile';
import { contentPathOf } from '~/lib/book/editing/contentPath';
import { parseEditRequest } from '~/lib/book/editing/editTargets';

export function EditorView() {
    const params = useSearchParams();
    const request = useMemo(() => parseEditRequest(params), [params]);

    if (request.file === null) return <FilePicker />;
    if (contentPathOf(request.file) === null) return <MissingFile />;
    return (
        <LazyChapterEditor
            file={request.file}
            key={request.file}
            line={request.line}
        />
    );
}

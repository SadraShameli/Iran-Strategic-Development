'use client';

import { useSearchParams } from 'next/navigation';

import {
    OpeningEditor,
    OpeningPicker,
} from '~/components/editor/OpeningEditor';

export function OpeningEdit() {
    const hasFile = useSearchParams().has('file');
    return (
        <div className="flex appear-late flex-col">
            {hasFile ? <OpeningEditor /> : <OpeningPicker />}
        </div>
    );
}

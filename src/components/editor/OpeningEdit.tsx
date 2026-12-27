'use client';

import { useSearchParams } from 'next/navigation';

import {
    OpeningEditor,
    OpeningPicker,
} from '~/components/editor/OpeningEditor';

export function OpeningEdit() {
    return useSearchParams().has('file') ? (
        <OpeningEditor />
    ) : (
        <OpeningPicker />
    );
}

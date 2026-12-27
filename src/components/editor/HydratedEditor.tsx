'use client';

import {
    ChapterEditor,
    type ChapterEditorProps,
} from '~/components/editor/ChapterEditor';
import { OpeningEditor } from '~/components/editor/OpeningEditor';
import { useIsHydrated } from '~/hooks/useIsHydrated';

export function HydratedEditor(props: ChapterEditorProps) {
    return useIsHydrated() ? <ChapterEditor {...props} /> : <OpeningEditor />;
}

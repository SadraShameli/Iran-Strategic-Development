import {
    SaveState,
    type SessionState,
} from '~/components/editor/EditorSession';
import { hasArabicLetters } from '~/lib/book/editing/arabicLetters';

export interface EditorAffordances {
    readonly canEdit: boolean;
    readonly canFixLetters: boolean;
    readonly canSave: boolean;
}

export function editorAffordances(
    state: Pick<SessionState, 'isDirty' | 'isLocked' | 'save'>,
    text: string,
): EditorAffordances {
    const canEdit = !state.isLocked;
    return {
        canEdit,
        canFixLetters: canEdit && hasArabicLetters(text),
        canSave: canEdit && (state.isDirty || state.save === SaveState.Failed),
    };
}

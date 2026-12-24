import { describe, expect, it } from 'vitest';

import { editorAffordances } from '~/components/editor/editorAffordances';
import { SaveState } from '~/components/editor/EditorSession';

const ARABIC = 'كتاب عربي';
const PERSIAN = 'کتاب فارسی';

describe('editorAffordances', () => {
    it('lets the writer edit, fix letters and save unsaved text', () => {
        expect(
            editorAffordances(
                { isDirty: true, isLocked: false, save: SaveState.Idle },
                ARABIC,
            ),
        ).toEqual({ canEdit: true, canFixLetters: true, canSave: true });
    });

    it('allows nothing that changes the text while a draft is undecided', () => {
        expect(
            editorAffordances(
                { isDirty: true, isLocked: true, save: SaveState.Failed },
                ARABIC,
            ),
        ).toEqual({ canEdit: false, canFixLetters: false, canSave: false });
    });

    it('offers the letter fix only when there is something to fix', () => {
        expect(
            editorAffordances(
                { isDirty: false, isLocked: false, save: SaveState.Saved },
                PERSIAN,
            ),
        ).toEqual({ canEdit: true, canFixLetters: false, canSave: false });
    });

    it('retries a failed save even when the text looks clean', () => {
        expect(
            editorAffordances(
                { isDirty: false, isLocked: false, save: SaveState.Failed },
                PERSIAN,
            ).canSave,
        ).toBe(true);
    });
});

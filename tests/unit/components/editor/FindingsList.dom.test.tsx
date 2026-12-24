import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CheckProblem } from '~/components/editor/BookApi';

import { FindingsList } from '~/components/editor/FindingsList';
import { Severity } from '~/lib/book/checks/Check';
import { Locale } from '~/lib/i18n/Locale';

import { click, mount, type Mounted, textOf } from '../dom';

const ARABIC_LETTERS: CheckProblem = {
    code: 'arabic-letters',
    file: 'content/book/part-2/vision.md',
    line: 3,
    message: 'uses Arabic ي or ك; write Persian ی and ک',
    severity: Severity.Warning,
};

const FIX = 'Use Persian ی and ک';

function fixButton(view: Mounted): HTMLButtonElement | null {
    return (
        [...view.container.querySelectorAll('button')].find(
            (candidate) => textOf(candidate) === FIX,
        ) ?? null
    );
}

describe('FindingsList', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('fixes the Arabic letters when the text can be edited', () => {
        const onFixLetters = vi.fn();
        view = mount(
            <FindingsList
                canFixLetters
                onFixLetters={onFixLetters}
                onGoTo={vi.fn()}
                problems={[ARABIC_LETTERS]}
            />,
        );

        click(fixButton(view));

        expect(onFixLetters).toHaveBeenCalledOnce();
    });

    it('explains the finding and its line in Persian', () => {
        view = mount(
            <FindingsList
                canFixLetters
                onFixLetters={vi.fn()}
                onGoTo={vi.fn()}
                problems={[ARABIC_LETTERS]}
            />,
            Locale.Persian,
        );

        expect(textOf(view.container)).toContain('ی یا ک عربی دارد');
        expect(textOf(view.container)).toContain('سطر ۳');
        expect(textOf(view.container)).toContain('رفتن به سطر');
    });

    it('lists the finding without a fix while kept changes wait for a choice', () => {
        view = mount(
            <FindingsList
                canFixLetters={false}
                onFixLetters={vi.fn()}
                onGoTo={vi.fn()}
                problems={[ARABIC_LETTERS]}
            />,
        );

        expect(textOf(view.container)).toContain(ARABIC_LETTERS.message);
        expect(fixButton(view)).toBeNull();
    });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';

import type { CheckProblem } from '~/components/editor/BookApi';
import { FindingsList } from '~/components/editor/FindingsList';
import { Severity } from '~/lib/book/checks/Check';
import { isolated } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';

const ARABIC_LETTERS: CheckProblem = {
    code: 'arabic-letters',
    file: 'content/book/part-2/vision.md',
    line: 3,
    message: 'uses Arabic ي or ك; write Persian ی and ک',
    severity: Severity.Warning,
};

const FIX = `Use Persian ${isolated('ی')} and ${isolated('ک')}`;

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
                book={null}
                canFixLetters
                id="problems"
                onFixLetters={onFixLetters}
                onGoTo={vi.fn()}
                problems={[ARABIC_LETTERS]}
            />,
        );

        click(fixButton(view));

        expect(onFixLetters).toHaveBeenCalledOnce();
    });

    it.each([
        [Locale.English, Severity.Error, 'Error'],
        [Locale.Dutch, Severity.Warning, 'Waarschuwing'],
        [Locale.Persian, Severity.Warning, 'هشدار'],
    ])('writes in %s how serious a finding is', (locale, severity, name) => {
        view = mount(
            <FindingsList
                book={null}
                canFixLetters={false}
                id="problems"
                onFixLetters={vi.fn()}
                onGoTo={vi.fn()}
                problems={[{ ...ARABIC_LETTERS, severity }]}
            />,
            locale,
        );

        expect(textOf(view.container.querySelector('li'))).toContain(name);
    });

    it('explains the finding and its line in Persian', () => {
        view = mount(
            <FindingsList
                book={null}
                canFixLetters
                id="problems"
                onFixLetters={vi.fn()}
                onGoTo={vi.fn()}
                problems={[ARABIC_LETTERS]}
            />,
            Locale.Persian,
        );

        expect(textOf(view.container)).toContain('ی یا ک عربی هست');
        expect(textOf(view.container)).toContain('سطر ۳');
        expect(textOf(view.container)).toContain('رفتن به سطر');
    });

    it('lists the finding without a fix while kept changes wait for a choice', () => {
        view = mount(
            <FindingsList
                book={null}
                canFixLetters={false}
                id="problems"
                onFixLetters={vi.fn()}
                onGoTo={vi.fn()}
                problems={[ARABIC_LETTERS]}
            />,
        );

        expect(textOf(view.container)).toContain('Write the Persian');
        expect(fixButton(view)).toBeNull();
    });
});

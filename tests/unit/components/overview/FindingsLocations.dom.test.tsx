import { afterEach, describe, expect, it, vi } from 'vitest';
import { goTo } from '~tests/stubs/addressBar';
import { mount, type Mounted, press, textOf } from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { FindingsTable } from '~/components/overview/FindingsTable';
import { Severity } from '~/lib/book/checks/Check';
import { withoutDirectionMarks } from '~/lib/i18n/bidi';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const FINDINGS = ['part-1/watering.md', 'part-2/watering.md'].map((file) => ({
    code: 'raw-html',
    file: `content/book/${file}`,
    message: 'contains HTML',
    severity: Severity.Warning,
}));

describe('the place filter of the findings', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        goTo('');
    });

    it('tells files with the same name apart', () => {
        view = mount(
            <FindingsTable book={sampleSnapshot()} findings={FINDINGS} />,
        );
        const filter = [
            ...view.container.querySelectorAll('[role="combobox"]'),
        ].find((element) =>
            element.getAttribute('aria-label')?.includes('Place'),
        );
        press(filter ?? null, 'Enter');

        expect(
            [...document.body.querySelectorAll('[role="option"]')].map(
                (option) => withoutDirectionMarks(textOf(option)),
            ),
        ).toEqual([
            'All places',
            'Text “part-1/watering”',
            'Text “part-2/watering”',
        ]);
    });
});

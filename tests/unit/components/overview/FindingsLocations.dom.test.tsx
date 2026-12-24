import { afterEach, describe, expect, it, vi } from 'vitest';

import { FindingsTable } from '~/components/overview/FindingsTable';
import { Severity } from '~/lib/book/checks/Check';

import { goTo } from '../../../stubs/addressBar';
import { mount, type Mounted, press, textOf } from '../dom';

vi.mock('next/navigation', async () => import('../../../stubs/addressBar'));

const FINDINGS = ['part-1/watering.md', 'part-2/watering.md'].map((file) => ({
    code: 'raw-html',
    file: `content/book/${file}`,
    message: 'contains HTML',
    severity: Severity.Warning,
}));

describe('the location filter of the findings', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        goTo('');
    });

    it('tells files with the same name apart', () => {
        view = mount(<FindingsTable findings={FINDINGS} />);
        const filter = [
            ...view.container.querySelectorAll('[role="combobox"]'),
        ].find((element) =>
            element.getAttribute('aria-label')?.includes('Location'),
        );
        press(filter ?? null, 'Enter');

        expect(
            [...document.body.querySelectorAll('[role="option"]')].map(
                (option) => textOf(option),
            ),
        ).toEqual(['All files', 'part-1/watering.md', 'part-2/watering.md']);
    });
});

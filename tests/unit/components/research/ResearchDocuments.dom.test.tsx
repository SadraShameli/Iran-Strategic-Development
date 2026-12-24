import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ResearchDocuments } from '~/components/research/ResearchDocuments';
import { Locale } from '~/lib/i18n/Locale';

import { goTo } from '../../../stubs/addressBar';
import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
    type,
} from '../dom';
import { sampleIndex } from './researchSample';

vi.mock('next/navigation', async () => import('../../../stubs/addressBar'));

function rows(page: HTMLElement): HTMLElement[] {
    return [...page.querySelectorAll<HTMLElement>(':scope tbody tr[data-row]')];
}

describe('ResearchDocuments', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        goTo('');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    function render(locale = Locale.English): HTMLElement {
        view = mount(<ResearchDocuments index={sampleIndex()} />, locale);
        return view.container;
    }

    it('lists every document with its id, kind and size, and links it', () => {
        const [finland, dossier] = rows(render());

        expect(textOf(finland)).toContain('فنلاند');
        expect(textOf(finland)).toContain('countries/finland');
        expect(textOf(finland)).toContain('Country studies');
        expect(textOf(finland?.querySelector('td:last-child'))).toBe('20');
        expect(finland?.querySelector('a')?.getAttribute('href')).toBe(
            '/research?doc=countries/finland',
        );
        expect(textOf(dossier?.querySelector('td:last-child'))).toBe('1,234');
    });

    it('finds a document by its title or by its id', async () => {
        const page = render();
        const input = page.querySelector('input');

        type(input, 'فنلاند');
        await settle(250);
        expect(rows(page).map((row) => row.dataset.row)).toEqual([
            'countries/finland',
        ]);
        type(input, 'p16');
        await settle(250);

        expect(rows(page).map((row) => row.dataset.row)).toEqual([
            'rc/p16-rc02',
        ]);
    });

    it('narrows to one kind in Persian', async () => {
        const page = render(Locale.Persian);
        expect(textOf(rows(page)[0])).toContain('مطالعه کشورها');
        expect(textOf(rows(page)[1])).toContain('۱٬۲۳۴');

        press(page.querySelector('button[role="combobox"]'), 'Enter');
        click(roleNamed('option', 'مطالعه کشورها'));
        await settle();

        expect(rows(page).map((row) => row.dataset.row)).toEqual([
            'countries/finland',
        ]);
    });
});

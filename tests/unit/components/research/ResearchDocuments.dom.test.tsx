import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goTo } from '~tests/stubs/addressBar';
import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
    type,
} from '~tests/unit/components/dom';

import {
    ListPlace,
    ResearchDocuments,
    useDocumentList,
} from '~/components/research/ResearchDocuments';
import { Locale } from '~/lib/i18n/Locale';

import { sampleIndex } from './researchSample';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

function rows(page: HTMLElement): HTMLElement[] {
    return [...page.querySelectorAll<HTMLElement>(':scope tbody tr[data-row]')];
}

const INDEX = sampleIndex();

function Documents({ openId = null }: Readonly<{ openId?: null | string }>) {
    const list = useDocumentList(INDEX, openId);
    return (
        <ResearchDocuments
            list={list}
            openId={openId}
            place={openId === null ? ListPlace.Page : ListPlace.Beside}
        />
    );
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
        view = mount(<Documents />, locale);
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

    it('keeps the search and the order in the link of a document', () => {
        goTo('?documents-sort=-words&q=x');
        const [dossier] = rows(render());

        expect(dossier?.querySelector('a')?.getAttribute('href')).toBe(
            '/research?doc=rc/p16-rc02&documents-sort=-words',
        );
    });

    it('marks the open document and brings it into view', () => {
        const scrollIntoView = vi.fn();
        Element.prototype.scrollIntoView = scrollIntoView;
        view = mount(<Documents openId="rc/p16-rc02" />);

        expect(
            view.container.querySelector('[aria-current="page"]')?.textContent,
        ).toBe('P16-RC02');
        expect(scrollIntoView.mock.contexts).toContain(
            view.container.querySelector('[data-row="rc/p16-rc02"]'),
        );
    });
});

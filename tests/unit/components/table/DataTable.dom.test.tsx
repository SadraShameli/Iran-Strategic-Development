import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DataColumn } from '~/components/table/dataColumn';

import { DataTable } from '~/components/table/DataTable';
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

vi.mock('next/navigation', async () => import('../../../stubs/addressBar'));

interface Plant {
    readonly name: string;
    readonly place: string;
    readonly pots: number;
}

const COLUMNS: DataColumn<Plant>[] = [
    {
        cell: ({ name }) => name,
        header: 'Plant',
        id: 'name',
        searchText: ({ name }) => name,
        sortValue: ({ name }) => name,
    },
    {
        cell: ({ place }) => place,
        filter: {
            allLabel: 'All places',
            label: 'Place',
            options: [
                { label: 'Balcony', value: 'balcony' },
                { label: 'Roof', value: 'roof' },
            ],
            valueOf: ({ place }) => place,
        },
        header: 'Place',
        id: 'place',
    },
    {
        cell: ({ pots }) => String(pots),
        header: 'Pots',
        id: 'pots',
        sortValue: ({ pots }) => pots,
    },
];

const PLANTS: Plant[] = [
    { name: 'ریحان', place: 'balcony', pots: 10 },
    { name: 'نعنا', place: 'roof', pots: 9 },
    { name: 'گوجه', place: 'roof', pots: 100 },
];

function button(page: HTMLElement, name: string): Element | null {
    return (
        [...page.querySelectorAll('button')].find(
            (candidate) =>
                candidate.getAttribute('aria-label') === name ||
                textOf(candidate) === name,
        ) ?? null
    );
}

function manyPlants(count: number): Plant[] {
    return Array.from({ length: count }, (_, index) => ({
        name: `plant ${String(index + 1)}`,
        place: 'roof',
        pots: index,
    }));
}

function names(page: HTMLElement): string[] {
    return [
        ...page.querySelectorAll<HTMLElement>(':scope tbody tr[data-row]'),
    ].map((row) => row.dataset.row ?? '');
}

describe('DataTable', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        goTo('');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    function render(rows = PLANTS, locale = Locale.English): HTMLElement {
        view = mount(
            <DataTable
                columns={COLUMNS}
                defaultSize={10}
                label="Plants"
                rowKey={({ name }) => name}
                rowProps={({ name }) => ({ 'data-row': name })}
                rows={rows}
                scope="plants"
                searchLabel="Search plants…"
            />,
            locale,
        );
        return view.container;
    }

    it('sorts up, then down, then back to the order it came in', () => {
        const page = render();
        const sortOf = () =>
            button(page, 'Pots')?.closest('th')?.getAttribute('aria-sort');

        click(button(page, 'Pots'));
        expect(names(page)).toEqual(['نعنا', 'ریحان', 'گوجه']);
        expect(sortOf()).toBe('ascending');
        click(button(page, 'Pots'));
        expect(names(page)).toEqual(['گوجه', 'ریحان', 'نعنا']);
        expect(sortOf()).toBe('descending');
        click(button(page, 'Pots'));

        expect(names(page)).toEqual(['ریحان', 'نعنا', 'گوجه']);
        expect(sortOf()).toBe('none');
        expect(globalThis.location.search).toBe('');
    });

    it('offers no sorting on a column that has none', () => {
        const page = render();

        expect(page.querySelector(':scope th:nth-child(2) button')).toBeNull();
        expect(textOf(page.querySelector('th:nth-child(2)'))).toBe('Place');
    });

    it('filters by a choice and lets go of it again', async () => {
        const page = render();
        const trigger = () => page.querySelector('[aria-label="Place"]');
        expect(button(page, 'Reset')).toBeNull();

        press(trigger(), 'Enter');
        click(roleNamed('option', 'Roof'));
        await settle();
        expect(names(page)).toEqual(['نعنا', 'گوجه']);
        expect(textOf(trigger())).toBe('Roof');
        expect(button(page, 'Reset')).not.toBeNull();

        press(trigger(), 'Enter');
        click(roleNamed('option', 'All places'));
        await settle();
        expect(names(page)).toHaveLength(3);
        expect(button(page, 'Reset')).toBeNull();
    });

    it('searches once typing pauses and clears with one button', async () => {
        const page = render();
        const input = page.querySelector('input');
        expect(button(page, 'Clear the search')).toBeNull();

        type(input, 'نعنا');
        expect(names(page)).toHaveLength(3);
        await settle(250);
        expect(names(page)).toEqual(['نعنا']);
        click(button(page, 'Clear the search'));
        await settle(250);

        expect(input?.value).toBe('');
        expect(names(page)).toHaveLength(3);
    });

    it('shows more rows per page and starts at the first one', async () => {
        goTo('?plants-page=2');
        const page = render(manyPlants(30));
        expect(names(page)[0]).toBe('plant 11');

        const size = [
            ...page.querySelectorAll(':scope [data-slot="table-pager"] button'),
        ].find((candidate) => textOf(candidate) === '10');
        press(size ?? null, 'Enter');
        click(roleNamed('option', '25'));
        await settle();

        expect(names(page)).toHaveLength(25);
        expect(names(page)[0]).toBe('plant 1');
        expect(textOf(page)).toContain('1–25 of 30');
    });

    it('steps through its pages and stops at both ends', () => {
        const page = render(manyPlants(12));
        expect(button(page, 'Previous page')).toHaveProperty('disabled', true);

        click(button(page, 'Next page'));

        expect(names(page)).toEqual(['plant 11', 'plant 12']);
        expect(button(page, 'Page 2')?.getAttribute('aria-current')).toBe(
            'page',
        );
        expect(button(page, 'Next page')).toHaveProperty('disabled', true);
        click(button(page, 'Previous page'));
        expect(names(page)[0]).toBe('plant 1');
    });

    it('speaks Persian around its rows', () => {
        const page = render(manyPlants(12), Locale.Persian);

        expect(button(page, 'صفحه بعد')).not.toBeNull();
        expect(button(page, 'صفحه ۲')).not.toBeNull();
        expect(textOf(page.querySelector('[aria-live="polite"]'))).toContain(
            '۱۰',
        );
    });
});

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

import type { DataColumn } from '~/components/table/dataColumn';
import { DataTable } from '~/components/table/DataTable';
import { Locale } from '~/lib/i18n/Locale';
import { TableLayout } from '~/lib/table/tableLayout';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

interface Plant {
    readonly name: string;
    readonly place: string;
    readonly pots?: number;
}

const PHONE = 358;

const COLUMNS: DataColumn<Plant>[] = [
    {
        cell: ({ name, pots }, { layout }) =>
            layout === TableLayout.Compact
                ? `${name}: ${String(pots)} pots`
                : name,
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
        from: TableLayout.Medium,
        header: 'Place',
        id: 'place',
    },
    {
        cell: ({ pots }) => String(pots),
        from: TableLayout.Medium,
        header: 'Pots',
        id: 'pots',
        isLargestFirst: true,
        searchNumber: ({ pots }) => pots,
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

function openAt(openRow: string) {
    return (
        <DataTable
            columns={COLUMNS}
            defaultSize={10}
            label="Plants"
            openRow={openRow}
            rowKey={({ name }) => name}
            rowProps={({ name }) => ({ 'data-row': name })}
            rows={manyPlants(35)}
            scope="plants"
            searchLabel="Search plants"
        />
    );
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

    it('sorts from the largest, then from the smallest, then back to the order it came in', () => {
        const page = render();
        const sortOf = () =>
            button(page, 'Pots')?.closest('th')?.getAttribute('aria-sort');

        click(button(page, 'Pots'));
        expect(names(page)).toEqual(['گوجه', 'ریحان', 'نعنا']);
        expect(sortOf()).toBe('descending');
        click(button(page, 'Pots'));
        expect(names(page)).toEqual(['نعنا', 'ریحان', 'گوجه']);
        expect(sortOf()).toBe('ascending');
        click(button(page, 'Pots'));

        expect(names(page)).toEqual(['ریحان', 'نعنا', 'گوجه']);
        expect(sortOf()).toBe('none');
        expect(globalThis.location.search).toBe('');
    });

    it('keeps rows without a value at the end in both directions', () => {
        const page = render([{ name: 'سیر', place: 'roof' }, ...PLANTS]);

        click(button(page, 'Pots'));
        expect(names(page).at(-1)).toBe('سیر');
        click(button(page, 'Pots'));
        expect(names(page).at(-1)).toBe('سیر');
        expect(names(page)[0]).toBe('نعنا');
    });

    it('finds a row by its whole number in any digits', async () => {
        const page = render();

        for (const typed of ['10', '۱۰']) {
            type(page.querySelector('input'), typed);
            await settle(250);
            expect(names(page)).toEqual(['ریحان']);
        }
    });

    it('ignores spaces around a search and leaves them in the field', async () => {
        const page = render();
        const input = page.querySelector('input');

        type(input, ' ');
        await settle(250);
        expect(names(page)).toHaveLength(3);
        expect(globalThis.location.search).toBe('');

        type(input, 'نعنا ');
        await settle(250);
        expect(names(page)).toEqual(['نعنا']);
        expect(input?.value).toBe('نعنا ');
    });

    it('offers to remove filters only while there is one, and keeps the search and the order', async () => {
        goTo('?plants-q=ن&plants-sort=name');
        const page = render();
        expect(button(page, 'Reset filters')).toBeNull();

        press(page.querySelector('[aria-label="Place"]'), 'Enter');
        click(roleNamed('option', 'Roof'));
        await settle();
        click(button(page, 'Reset filters'));

        expect(button(page, 'Reset filters')).toBeNull();
        expect(document.activeElement).toBe(page.querySelector('input'));
        expect(globalThis.location.search).toBe(
            `?${new URLSearchParams({ 'plants-q': 'ن', 'plants-sort': 'name' }).toString()}`,
        );
    });

    it('hides the pages when nothing is found, and says so', () => {
        goTo('?plants-q=zzz');
        const page = render();

        expect(textOf(page.querySelector('[role="status"]'))).toBe(
            'Nothing foundTry another word or another spelling.',
        );
        expect(page.querySelector('[data-slot="table-pager"]')).toBeNull();
    });

    it('gives a title its room when the letters are twice as large', () => {
        const width = vi
            .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
            .mockReturnValue(1000);
        const columns = (page: HTMLElement) =>
            page.querySelectorAll(':scope tbody tr:first-child td').length;
        const usual = columns(render());
        view?.unmount();

        document.documentElement.style.fontSize = '32px';
        const large = columns(render());
        document.documentElement.style.fontSize = '';
        width.mockRestore();

        expect([usual, large]).toEqual([3, 1]);
    });

    describe('on a phone', () => {
        beforeEach(() => {
            vi.spyOn(
                HTMLElement.prototype,
                'clientWidth',
                'get',
            ).mockReturnValue(PHONE);
        });

        afterEach(() => {
            vi.restoreAllMocks();
        });

        it('puts what a row says under its title instead of in columns', () => {
            const page = render();

            expect(
                page.querySelectorAll(':scope tbody tr:first-child td'),
            ).toHaveLength(1);
            expect(textOf(page.querySelector(':scope tbody tr'))).toBe(
                'ریحان: 10 pots',
            );
        });

        it('sorts with a menu, because the heads are not there', async () => {
            const page = render();
            press(page.querySelector('[aria-label="Order"]'), 'Enter');
            click(roleNamed('option', 'Pots'));
            await settle();
            expect(names(page)).toEqual(['گوجه', 'ریحان', 'نعنا']);

            click(button(page, 'Reverse the order'));
            expect(names(page)).toEqual(['نعنا', 'ریحان', 'گوجه']);

            press(page.querySelector('[aria-label="Order"]'), 'Enter');
            click(roleNamed('option', 'Usual order'));
            await settle();
            expect(names(page)).toEqual(['ریحان', 'نعنا', 'گوجه']);
        });
    });

    it.each([
        { scrolls: 1, top: -400 },
        { scrolls: 0, top: 120 },
    ])(
        'brings its top back when a new page would start above the screen ($top)',
        ({ scrolls, top }) => {
            const page = render(manyPlants(12));
            const table = page.querySelector('[data-slot="data-table"]');
            if (!table) throw new Error('no table');
            const scroll = vi.fn<() => void>();
            table.scrollIntoView = scroll;
            table.getBoundingClientRect = () => new DOMRect(0, top, 300, 800);

            click(button(page, 'Next page'));

            expect(scroll).toHaveBeenCalledTimes(scrolls);
        },
    );

    it('offers no sorting on a column that has none', () => {
        const page = render();

        expect(page.querySelector(':scope th:nth-child(2) button')).toBeNull();
        expect(textOf(page.querySelector('th:nth-child(2)'))).toBe('Place');
    });

    it('filters by a choice and lets go of it again', async () => {
        const page = render();
        const trigger = () => page.querySelector('[aria-label="Place"]');
        expect(button(page, 'Reset filters')).toBeNull();

        press(trigger(), 'Enter');
        click(roleNamed('option', 'Roof'));
        await settle();
        expect(names(page)).toEqual(['نعنا', 'گوجه']);
        expect(textOf(trigger())).toBe('Roof');
        expect(button(page, 'Reset filters')).not.toBeNull();

        press(trigger(), 'Enter');
        click(roleNamed('option', 'All places'));
        await settle();
        expect(names(page)).toHaveLength(3);
        expect(button(page, 'Reset filters')).toBeNull();
    });

    it('searches once typing pauses and clears with one button', async () => {
        const page = render();
        const input = page.querySelector('input');
        expect(button(page, 'Clear search')).toBeNull();

        type(input, 'نعنا');
        expect(names(page)).toHaveLength(3);
        await settle(250);
        expect(names(page)).toEqual(['نعنا']);
        click(button(page, 'Clear search'));
        expect(document.activeElement).toBe(input);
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
        expect(textOf(page)).toContain('1 to 25 of 30');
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

    it('turns to the page of the open row, and stays there when the reader turns on', async () => {
        goTo('?doc=plants/mint');
        view = mount(openAt('plant 24'));
        const { container } = view;
        await settle();
        expect(names(container)).toContain('plant 24');
        expect(globalThis.location.search).toBe(
            '?doc=plants/mint&plants-page=3',
        );

        click(button(container, 'Next page'));
        await settle();
        expect(names(container)).toContain('plant 34');

        view.rerender(openAt('plant 2'));
        await settle();
        expect(names(container)).toContain('plant 2');
    });
});

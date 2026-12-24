import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    DownloadMenu,
    type DownloadMenuProps,
} from '~/components/book/DownloadMenu';
import { Locale } from '~/lib/i18n/Locale';

import { click, mount, type Mounted, press, textOf, type } from '../dom';

function item(name: string): HTMLElement | null {
    return (
        [
            ...document.body.querySelectorAll<HTMLElement>(
                ':scope [role="menuitem"]',
            ),
        ].find((candidate) => textOf(candidate).includes(name)) ?? null
    );
}

function trigger(label = 'Download or print'): HTMLButtonElement | null {
    return document.body.querySelector(
        `button[aria-label="${CSS.escape(label)}"]`,
    );
}

describe('DownloadMenu', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    function render(
        overrides: Partial<DownloadMenuProps> = {},
        locale: Locale = Locale.English,
    ) {
        const props: DownloadMenuProps = {
            exports: [],
            fileName: 'باغبانی.pdf',
            href: `/api/book/pdf/${'a'.repeat(64)}`,
            onPrint: vi.fn(),
            range: null,
            ...overrides,
        };
        view = mount(<DownloadMenu {...props} />, locale);
        return props;
    }

    it('downloads the whole book under its title', () => {
        render();

        press(trigger(), 'Enter');
        const link = item('Download PDF');

        expect(link?.getAttribute('href')).toBe(
            `/api/book/pdf/${'a'.repeat(64)}`,
        );
        expect(link?.getAttribute('download')).toBe('باغبانی.pdf');
    });

    it('prints the book', () => {
        const props = render();

        press(trigger(), 'Enter');
        click(item('Print'));

        expect(props.onPrint).toHaveBeenCalledWith(
            `/api/book/pdf/${'a'.repeat(64)}`,
        );
    });

    it('offers the exports it is given', () => {
        render({
            exports: [
                {
                    fileName: 'chapter-6.pdf',
                    href: '/api/book/export?chapter=6',
                    label: 'This chapter',
                },
            ],
        });

        press(trigger(), 'Enter');

        expect(item('This chapter')?.getAttribute('href')).toBe(
            '/api/book/export?chapter=6',
        );
        expect(item('This chapter')?.getAttribute('download')).toBe(
            'chapter-6.pdf',
        );
    });

    it('waits for a compiled book', () => {
        render({ href: null });

        expect(trigger()?.disabled).toBe(true);
    });

    it('exports a page range the reader chooses, in book page numbers', () => {
        render({ range: { end: 39, pageCount: 552, start: 12 } });

        press(trigger(), 'Enter');
        click(item('Page range'));
        const [from, to] = [
            ...document.body.querySelectorAll<HTMLInputElement>(
                ':scope [role="dialog"] input',
            ),
        ];
        expect([from?.value, to?.value]).toEqual(['12', '39']);
        type(from ?? null, '37');
        type(to ?? null, '۵۸');

        expect(
            document.body
                .querySelector(':scope [role="dialog"] a[download]')
                ?.getAttribute('href'),
        ).toBe('/api/book/export?pages=37-58');
    });

    it('chooses a page range in Persian digits and asks for the same pages', () => {
        render(
            { range: { end: 39, pageCount: 552, start: 12 } },
            Locale.Persian,
        );

        press(trigger('دریافت یا چاپ'), 'Enter');
        click(item('چند صفحه'));

        expect(
            [
                ...document.body.querySelectorAll<HTMLInputElement>(
                    ':scope [role="dialog"] input',
                ),
            ].map(({ value }) => value),
        ).toEqual(['۱۲', '۳۹']);
        expect(
            document.body
                .querySelector(':scope [role="dialog"] a[download]')
                ?.getAttribute('href'),
        ).toBe('/api/book/export?pages=12-39');
    });
});

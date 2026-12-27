import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    focus,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
    type,
} from '~tests/unit/components/dom';

import {
    DownloadMenu,
    type DownloadMenuProps,
} from '~/components/book/DownloadMenu';
import { toast } from '~/components/ui/toast';
import { Locale } from '~/lib/i18n/Locale';

function item(name: string): HTMLElement | null {
    return (
        [
            ...document.body.querySelectorAll<HTMLElement>(
                ':scope [role="menuitem"]',
            ),
        ].find((candidate) => textOf(candidate).includes(name)) ?? null
    );
}

function rangeFields(): HTMLInputElement[] {
    return [
        ...document.body.querySelectorAll<HTMLInputElement>(
            ':scope [role="dialog"] input',
        ),
    ];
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
        vi.restoreAllMocks();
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

    it('says at once that a part of the book is being prepared', () => {
        const said = vi.spyOn(toast, 'info');
        render({
            exports: [{ fileName: '', href: '#part', label: 'This chapter' }],
        });

        press(trigger(), 'Enter');
        click(item('This chapter'));

        expect(said).toHaveBeenCalledExactlyOnceWith(
            'The PDF is being prepared. The download starts by itself.',
        );
    });

    it('waits for a compiled book', () => {
        render({ href: null });

        expect(trigger()?.disabled).toBe(true);
    });

    it('exports a page range the reader chooses, in book page numbers', async () => {
        render({ range: { end: 39, pageCount: 552, start: 12 } });

        press(trigger(), 'Enter');
        click(item('Choose pages'));
        await settle();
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

    it.each([
        [
            Locale.English,
            'Download or print',
            'Choose pages',
            'Choose a page from 1 to 552.',
        ],
        [
            Locale.Dutch,
            'Downloaden of afdrukken',
            'Pagina’s kiezen',
            'Kies een pagina van 1 t/m 552.',
        ],
        [
            Locale.Persian,
            'دریافت یا چاپ',
            'انتخاب صفحه‌ها',
            'صفحه‌ای از ۱ تا ۵۵۲ انتخاب کنید.',
        ],
    ])(
        'says in %s which pages a range can have',
        async (locale, label, name, text) => {
            render({ range: { end: 39, pageCount: 552, start: 12 } }, locale);
            press(trigger(label), 'Enter');
            click(item(name));
            await settle();
            const last = document.body.querySelectorAll<HTMLInputElement>(
                ':scope [role="dialog"] input',
            )[1];

            expect(document.body.textContent).not.toContain(text);
            type(last ?? null, '');

            const id = last?.getAttribute('aria-describedby') ?? '';
            const notice = document.querySelector(`#${CSS.escape(id)}`);
            expect(textOf(notice)).toBe(text);
        },
    );

    it.each([
        [
            Locale.English,
            'Download or print',
            'Choose pages',
            'The first page cannot come after the last page.',
        ],
        [
            Locale.Dutch,
            'Downloaden of afdrukken',
            'Pagina’s kiezen',
            'De eerste pagina kan niet na de laatste pagina komen.',
        ],
        [
            Locale.Persian,
            'دریافت یا چاپ',
            'انتخاب صفحه‌ها',
            'صفحه آغاز نمی‌تواند پس از صفحه پایان باشد.',
        ],
    ])(
        'waits in %s until the first page comes before the last',
        async (locale, label, name, text) => {
            render({ range: { end: 39, pageCount: 552, start: 12 } }, locale);
            press(trigger(label), 'Enter');
            click(item(name));
            await settle();
            const [first, last] = rangeFields();
            type(first ?? null, '40');

            const id = last?.getAttribute('aria-describedby') ?? '';
            const notice = document.querySelector(`#${CSS.escape(id)}`);
            expect(textOf(notice)).toBe(text);
            expect(last?.getAttribute('aria-invalid')).toBe('true');
            expect(
                document.body.querySelector(
                    ':scope [role="dialog"] a[download]',
                ),
            ).toBeNull();

            type(first ?? null, '39');

            expect(textOf(notice)).toBe('');
            expect(
                document.body
                    .querySelector(':scope [role="dialog"] a[download]')
                    ?.getAttribute('href'),
            ).toBe('/api/book/export?pages=39-39');
        },
    );

    it('downloads on Enter once the range is right', async () => {
        const followed: (null | string)[] = [];
        const onClick = (event: Event) => {
            if (!(event.target instanceof HTMLAnchorElement)) return;
            event.preventDefault();
            followed.push(event.target.getAttribute('href'));
        };
        render({ range: { end: 39, pageCount: 552, start: 12 } });
        press(trigger(), 'Enter');
        click(item('Choose pages'));
        await settle();
        const first = rangeFields()[0] ?? null;
        document.addEventListener('click', onClick, { capture: true });

        type(first, '40');
        press(first, 'Enter');
        expect(followed).toEqual([]);
        type(first, '37');
        press(first, 'Enter');
        await settle();
        document.removeEventListener('click', onClick, { capture: true });

        expect(followed).toEqual(['/api/book/export?pages=37-39']);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('writes a typed page in Persian digits after leaving the field', async () => {
        render(
            { range: { end: 39, pageCount: 552, start: 12 } },
            Locale.Persian,
        );
        press(trigger('دریافت یا چاپ'), 'Enter');
        click(item('انتخاب صفحه‌ها'));
        await settle();
        const first = rangeFields()[0] ?? null;
        const leave = () => {
            act(() => {
                first?.blur();
            });
        };

        focus(first);
        type(first, '20');
        leave();
        expect(first?.value).toBe('۲۰');

        focus(first);
        type(first, '9999');
        leave();
        expect(first?.value).toBe('9999');
    });

    it('returns to its button when the page range is closed', async () => {
        render({ range: { end: 39, pageCount: 552, start: 12 } });
        press(trigger(), 'Enter');
        click(item('Choose pages'));
        await settle();

        press(document.querySelector('[role="dialog"] input'), 'Escape');
        await settle();

        expect(document.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('chooses a page range in Persian digits and asks for the same pages', async () => {
        render(
            { range: { end: 39, pageCount: 552, start: 12 } },
            Locale.Persian,
        );

        press(trigger('دریافت یا چاپ'), 'Enter');
        click(item('انتخاب صفحه‌ها'));
        await settle();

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

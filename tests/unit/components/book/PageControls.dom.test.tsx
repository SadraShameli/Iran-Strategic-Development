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
    PageControls,
    type PageControlsProps,
} from '~/components/book/PageControls';
import { ViewMode } from '~/components/book/viewer/types';
import { Locale } from '~/lib/i18n/Locale';

function button(view: Mounted, label: string): HTMLButtonElement | null {
    return view.container.querySelector(
        `button[aria-label="${CSS.escape(label)}"]`,
    );
}

function buttonNames(view: Mounted): (null | string)[] {
    return [...view.container.querySelectorAll('button')].map((element) =>
        element.getAttribute('aria-label'),
    );
}

function enter(view: Mounted, value: string): void {
    focus(input(view));
    type(input(view), value);
    press(input(view), 'Enter');
}

function iconOf(view: Mounted, label: string): string {
    return button(view, label)?.querySelector('svg')?.classList.value ?? '';
}

function input(view: Mounted): HTMLInputElement | null {
    return view.container.querySelector('input');
}

function leave(view: Mounted): void {
    act(() => {
        input(view)?.blur();
    });
}

function notice(): string {
    return textOf(document.body.querySelector('[role="status"]'));
}

function props(overrides: Partial<PageControlsProps> = {}): PageControlsProps {
    return {
        disabled: false,
        mode: ViewMode.Continuous,
        onGoTo: vi.fn(),
        onNext: vi.fn(),
        onNextChapter: vi.fn(),
        onPrevious: vi.fn(),
        onPreviousChapter: vi.fn(),
        page: 37,
        pageCount: 211,
        ...overrides,
    };
}

describe('PageControls', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        vi.useRealTimers();
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    it('shows the current page out of the total', () => {
        view = mount(<PageControls {...props()} />);

        expect(input(view)?.value).toBe('37');
        expect(textOf(view.container)).toContain('of 211');
        expect(
            view.container
                .querySelector(':scope [role="group"]')
                ?.getAttribute('aria-label'),
        ).toBe('Page navigation');
    });

    it('steps one page at a time', () => {
        const handlers = props();
        view = mount(<PageControls {...handlers} />);

        click(button(view, 'Next page'));
        click(button(view, 'Previous page'));

        expect(handlers.onNext).toHaveBeenCalledTimes(1);
        expect(handlers.onPrevious).toHaveBeenCalledTimes(1);
    });

    it('disables stepping past the first and last page', () => {
        view = mount(<PageControls {...props({ page: 1 })} />);
        expect(button(view, 'Previous page')?.disabled).toBe(true);
        expect(button(view, 'Next page')?.disabled).toBe(false);

        view.rerender(<PageControls {...props({ page: 211 })} />);
        expect(button(view, 'Next page')?.disabled).toBe(true);
    });

    it('jumps to a typed page on Enter, in any digit script', () => {
        const handlers = props();
        view = mount(<PageControls {...handlers} />);

        enter(view, '42');
        enter(view, '۱۲۰');

        expect(handlers.onGoTo).toHaveBeenNthCalledWith(1, 42);
        expect(handlers.onGoTo).toHaveBeenNthCalledWith(2, 120);
    });

    it('goes to the typed page once, also when the reader leaves the field', () => {
        const handlers = props();
        view = mount(<PageControls {...handlers} />);

        focus(input(view));
        type(input(view), '42');
        leave(view);
        expect(handlers.onGoTo).toHaveBeenCalledExactlyOnceWith(42);

        focus(input(view));
        enter(view, '51');
        expect(handlers.onGoTo).toHaveBeenCalledTimes(2);
        expect(document.activeElement).not.toBe(input(view));
    });

    it('leaves the page alone when nothing or the same number was typed', () => {
        const handlers = props();
        view = mount(<PageControls {...handlers} />);

        for (const value of ['', '37']) {
            focus(input(view));
            type(input(view), value);
            leave(view);
        }

        expect(handlers.onGoTo).not.toHaveBeenCalled();
        expect(input(view)?.value).toBe('37');
        expect(input(view)?.getAttribute('aria-invalid')).toBe('false');
    });

    it('selects the number when the field is entered', () => {
        view = mount(<PageControls {...props()} />);

        focus(input(view));

        expect(input(view)?.selectionStart).toBe(0);
        expect(input(view)?.selectionEnd).toBe(2);
        expect(input(view)?.getAttribute('enterkeyhint')).toBe('go');
    });

    it.each([
        [Locale.English, 'Choose a page from 1 to 211.'],
        [Locale.Dutch, 'Kies een pagina van 1 t/m 211.'],
        [Locale.Persian, 'صفحه‌ای از ۱ تا ۲۱۱ انتخاب کنید.'],
    ])(
        'says in %s which pages exist until the page changes',
        async (locale, text) => {
            const handlers = props();
            view = mount(<PageControls {...handlers} />, locale);

            enter(view, '9999');
            await settle();
            expect(notice()).toBe(text);

            view.rerender(<PageControls {...handlers} page={38} />);
            await settle();
            expect(input(view)?.getAttribute('aria-invalid')).toBe('false');
            expect(notice()).toBe('');
        },
    );

    it('takes the sentence away by itself', () => {
        vi.useFakeTimers();
        view = mount(<PageControls {...props()} />);

        enter(view, '9999');
        act(() => {
            vi.advanceTimersByTime(8000);
        });

        expect(input(view)?.getAttribute('aria-invalid')).toBe('false');
    });

    it.each([
        [
            Locale.English,
            ['Next chapter', 'Next page', 'Previous page', 'Previous chapter'],
        ],
        [Locale.Persian, ['فصل قبل', 'صفحه قبل', 'صفحه بعد', 'فصل بعد']],
    ])(
        'puts the next page on the left beside each other, in %s',
        (locale, names) => {
            view = mount(
                <PageControls {...props({ mode: ViewMode.Spread })} />,
                locale,
            );
            const next = names.find((name) =>
                /next page|صفحه بعد/iu.test(name),
            );
            const previous = names.find((name) =>
                /previous page|صفحه قبل/iu.test(name),
            );

            expect(buttonNames(view)).toEqual(names);
            expect(iconOf(view, next ?? '')).toContain('chevron-left');
            expect(iconOf(view, previous ?? '')).toContain('chevron-right');
        },
    );

    it('points down to the next page when the pages scroll', () => {
        view = mount(<PageControls {...props()} />);

        expect(buttonNames(view)).toEqual([
            'Previous chapter',
            'Previous page',
            'Next page',
            'Next chapter',
        ]);
        expect(iconOf(view, 'Next page')).toContain('chevron-down');
        expect(iconOf(view, 'Previous page')).toContain('chevron-up');
    });

    it.each(['0', '999', 'abc'])(
        'rejects %j and restores the current page',
        (value) => {
            const handlers = props();
            view = mount(<PageControls {...handlers} />);

            enter(view, value);

            expect(handlers.onGoTo).not.toHaveBeenCalled();
            expect(input(view)?.value).toBe('37');
            expect(input(view)?.getAttribute('aria-invalid')).toBe('true');
        },
    );

    it('discards a draft on Escape', () => {
        view = mount(<PageControls {...props()} />);

        type(input(view), '99');
        press(input(view), 'Escape');

        expect(input(view)?.value).toBe('37');
    });

    it('follows the page the reader scrolls to unless they are typing', () => {
        const mounted = mount(<PageControls {...props()} />);
        view = mounted;
        mounted.rerender(<PageControls {...props({ page: 38 })} />);
        expect(input(mounted)?.value).toBe('38');

        act(() => {
            input(mounted)?.focus();
        });
        type(input(mounted), '5');
        mounted.rerender(<PageControls {...props({ page: 39 })} />);
        expect(input(mounted)?.value).toBe('5');
    });

    it('moves between chapters when there is one to move to', () => {
        const handlers = props({ onNextChapter: null });
        view = mount(<PageControls {...handlers} />);

        click(button(view, 'Previous chapter'));

        expect(handlers.onPreviousChapter).toHaveBeenCalledTimes(1);
        expect(button(view, 'Next chapter')?.disabled).toBe(true);
    });

    it('disables everything until the document is ready', () => {
        view = mount(<PageControls {...props({ disabled: true })} />);

        expect(input(view)?.disabled).toBe(true);
        expect(
            [...view.container.querySelectorAll('button')].every(
                (element) => element.disabled,
            ),
        ).toBe(true);
    });

    it('makes the total as pale as the buttons while nothing works', () => {
        const total = () =>
            view?.container.querySelector(':scope [role="group"] > div');
        view = mount(<PageControls {...props({ disabled: true })} />);
        expect(textOf(total())).toBe('of 211');
        expect(total()?.classList.contains('opacity-50')).toBe(true);

        view.rerender(<PageControls {...props()} />);

        expect(total()?.classList.contains('opacity-50')).toBe(false);
    });

    it('counts in Persian digits and accepts both scripts in Persian', () => {
        const handlers = props();
        view = mount(<PageControls {...handlers} />, Locale.Persian);

        expect(input(view)?.value).toBe('۳۷');
        expect(textOf(view.container)).toContain('از ۲۱۱');
        enter(view, '42');
        enter(view, '۱۲۰');
        click(button(view, 'صفحه بعد'));

        expect(handlers.onGoTo).toHaveBeenNthCalledWith(1, 42);
        expect(handlers.onGoTo).toHaveBeenNthCalledWith(2, 120);
        expect(handlers.onNext).toHaveBeenCalledTimes(1);
        expect(
            button(view, 'صفحه بعد')?.getAttribute('aria-keyshortcuts'),
        ).toBe('ArrowLeft');
    });
});

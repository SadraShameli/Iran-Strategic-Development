import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    PageControls,
    type PageControlsProps,
} from '~/components/book/PageControls';
import { Locale } from '~/lib/i18n/Locale';

import { click, mount, type Mounted, press, textOf, type } from '../dom';

function button(view: Mounted, label: string): HTMLButtonElement | null {
    return view.container.querySelector(
        `button[aria-label="${CSS.escape(label)}"]`,
    );
}

function input(view: Mounted): HTMLInputElement | null {
    return view.container.querySelector('input');
}

function props(overrides: Partial<PageControlsProps> = {}): PageControlsProps {
    return {
        disabled: false,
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
        view?.unmount();
        view = undefined;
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

        type(input(view), '42');
        press(input(view), 'Enter');
        type(input(view), '۱۲۰');
        press(input(view), 'Enter');

        expect(handlers.onGoTo).toHaveBeenNthCalledWith(1, 42);
        expect(handlers.onGoTo).toHaveBeenNthCalledWith(2, 120);
    });

    it.each(['0', '999', 'abc'])(
        'rejects %j and restores the current page',
        (value) => {
            const handlers = props();
            view = mount(<PageControls {...handlers} />);

            type(input(view), value);
            press(input(view), 'Enter');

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

    it('counts in Persian digits and accepts both scripts in Persian', () => {
        const handlers = props();
        view = mount(<PageControls {...handlers} />, Locale.Persian);

        expect(input(view)?.value).toBe('۳۷');
        expect(textOf(view.container)).toContain('از ۲۱۱');
        type(input(view), '42');
        press(input(view), 'Enter');
        type(input(view), '۱۲۰');
        press(input(view), 'Enter');
        click(button(view, 'صفحه بعد'));

        expect(handlers.onGoTo).toHaveBeenNthCalledWith(1, 42);
        expect(handlers.onGoTo).toHaveBeenNthCalledWith(2, 120);
        expect(handlers.onNext).toHaveBeenCalledTimes(1);
        expect(
            button(view, 'صفحه بعد')?.getAttribute('aria-keyshortcuts'),
        ).toBe('ArrowLeft');
    });
});

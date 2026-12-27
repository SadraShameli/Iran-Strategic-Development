import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import {
    HighlightBar,
    type HighlightBarProps,
} from '~/components/book/HighlightBar';
import { HighlightStatus } from '~/hooks/useHighlight';
import { Locale } from '~/lib/i18n/Locale';

describe('HighlightBar', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    function progress(
        locale: Locale,
        overrides: Partial<HighlightBarProps>,
    ): string {
        view = mount(
            <HighlightBar
                count={12}
                index={null}
                onClear={vi.fn()}
                onNext={vi.fn()}
                onPrevious={vi.fn()}
                query="شهر"
                status={HighlightStatus.Ready}
                {...overrides}
            />,
            locale,
        );
        return textOf(view.container.querySelector('[aria-live="polite"]'));
    }

    it.each<[Locale, Partial<HighlightBarProps>, string]>([
        [Locale.English, {}, '12 matches'],
        [Locale.English, { count: 1 }, '1 match'],
        [Locale.English, { index: 2 }, '3 of 12'],
        [Locale.English, { count: 0 }, 'Nothing found on the pages'],
        [Locale.Persian, {}, '۱۲ مورد'],
        [Locale.Persian, { index: 2 }, '۳ از ۱۲'],
        [
            Locale.Persian,
            { count: 0, status: HighlightStatus.Loading },
            'در حال نشانه‌گذاری…',
        ],
        [
            Locale.Persian,
            { status: HighlightStatus.Unavailable },
            'در این نسخه نشانه‌گذاری نشده است',
        ],
    ])('reports progress in %s for %j', (locale, overrides, expected) => {
        expect(progress(locale, overrides)).toBe(expected);
    });

    it('offers no steps when there is nothing to step to', () => {
        progress(Locale.Dutch, { count: 0 });

        expect(
            [...(view?.container.querySelectorAll('button') ?? [])].map(
                (button) => button.getAttribute('aria-label'),
            ),
        ).toEqual(['Markeringen wissen']);
    });

    it('names its buttons in Persian', () => {
        progress(Locale.Persian, {});

        expect(
            [...(view?.container.querySelectorAll('button') ?? [])].map(
                (button) => button.getAttribute('aria-label'),
            ),
        ).toEqual(['مورد قبلی', 'مورد بعدی', 'پاک کردن نشانه‌ها']);
    });
});

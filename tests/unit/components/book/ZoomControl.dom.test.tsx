import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    textOf,
} from '~tests/unit/components/dom';

import { ZoomPreset } from '~/components/book/viewer/types';
import {
    ZoomControl,
    type ZoomControlProps,
} from '~/components/book/ZoomControl';
import { signOnTheLeft } from '~/lib/i18n/bidi';
import { Locale } from '~/lib/i18n/Locale';

function button(label: string): HTMLButtonElement | null {
    return document.body.querySelector(
        `button[aria-label^="${CSS.escape(label)}"]`,
    );
}

function menuItems(): HTMLElement[] {
    return [
        ...document.body.querySelectorAll<HTMLElement>(
            ':scope [role="menuitemradio"]',
        ),
    ];
}

function openMenu(): void {
    press(button('Zoom level'), 'Enter');
}

describe('ZoomControl', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    function render(
        overrides: Partial<ZoomControlProps> = {},
        locale: Locale = Locale.English,
    ): ZoomControlProps {
        const props: ZoomControlProps = {
            disabled: false,
            onZoom: vi.fn(),
            onZoomIn: vi.fn(),
            onZoomOut: vi.fn(),
            scale: 1.25,
            zoom: 1.25,
            ...overrides,
        };
        view = mount(<ZoomControl {...props} />, locale);
        return props;
    }

    it('shows the zoom as a percentage or as the fit mode', () => {
        render();
        expect(textOf(button('Zoom level'))).toBe('125%');

        view?.rerender(
            <ZoomControl
                disabled={false}
                onZoom={vi.fn()}
                onZoomIn={vi.fn()}
                onZoomOut={vi.fn()}
                scale={1.4}
                zoom={ZoomPreset.PageWidth}
            />,
        );
        expect(textOf(button('Zoom level'))).toBe('Fit width');
    });

    it('zooms in and out a step at a time', () => {
        const props = render();

        click(button('Zoom in'));
        click(button('Zoom out'));

        expect(props.onZoomIn).toHaveBeenCalledTimes(1);
        expect(props.onZoomOut).toHaveBeenCalledTimes(1);
    });

    it('stops at the zoom limits', () => {
        render({ scale: 3, zoom: 3 });
        expect(button('Zoom in')?.disabled).toBe(true);

        view?.unmount();
        render({ scale: 0.5, zoom: 0.5 });
        expect(button('Zoom out')?.disabled).toBe(true);
    });

    it('offers preset percentages and the fit modes, marking the current one', () => {
        render();

        openMenu();

        expect(menuItems().map((item) => textOf(item))).toEqual([
            '50%',
            '75%',
            '100%',
            '125%',
            '150%',
            '200%',
            '300%',
            'Fit width',
            'Fit page',
            'Automatic',
        ]);
        expect(
            menuItems()
                .find((item) => textOf(item) === '125%')
                ?.getAttribute('aria-checked'),
        ).toBe('true');
    });

    it('applies a chosen preset or fit mode', () => {
        const props = render();

        openMenu();
        click(menuItems().find((item) => textOf(item) === '200%') ?? null);
        openMenu();
        click(menuItems().find((item) => textOf(item) === 'Fit page') ?? null);

        expect(props.onZoom).toHaveBeenNthCalledWith(1, 2);
        expect(props.onZoom).toHaveBeenNthCalledWith(2, ZoomPreset.PageFit);
    });

    it('is disabled until the document is ready', () => {
        render({ disabled: true });

        expect(
            [...document.body.querySelectorAll('button')].every(
                (element) => element.disabled,
            ),
        ).toBe(true);
    });

    it('shows Persian percentages and applies the same zoom', () => {
        const props = render({}, Locale.Persian);
        const level = button('میزان بزرگ‌نمایی');
        expect(textOf(level)).toBe(signOnTheLeft('۱۲۵', '٪'));

        press(level, 'Enter');
        expect(
            menuItems()
                .slice(-3)
                .map((item) => textOf(item)),
        ).toEqual(['پهنای صفحه', 'کل صفحه', 'خودکار']);
        click(
            menuItems().find(
                (item) => textOf(item) === signOnTheLeft('۲۰۰', '٪'),
            ) ?? null,
        );

        expect(props.onZoom).toHaveBeenCalledWith(2);
    });
});

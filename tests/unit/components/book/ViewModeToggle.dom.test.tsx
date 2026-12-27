import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted } from '~tests/unit/components/dom';

import { ViewMode } from '~/components/book/viewer/types';
import { ViewModeToggle } from '~/components/book/ViewModeToggle';
import { Locale } from '~/lib/i18n/Locale';

function item(view: Mounted, label: string): HTMLElement | null {
    return view.container.querySelector(
        `:scope [aria-label="${CSS.escape(label)}"]`,
    );
}

describe('ViewModeToggle', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('marks the current layout', () => {
        view = mount(
            <ViewModeToggle
                disabled={false}
                mode={ViewMode.Spread}
                onChange={vi.fn()}
            />,
        );

        expect(
            item(view, 'Two-page spread')?.getAttribute('aria-checked'),
        ).toBe('true');
        expect(
            item(view, 'Continuous scroll')?.getAttribute('aria-checked'),
        ).toBe('false');
    });

    it('switches between continuous, single page and spread', () => {
        const onChange = vi.fn();
        view = mount(
            <ViewModeToggle
                disabled={false}
                mode={ViewMode.Continuous}
                onChange={onChange}
            />,
        );

        click(item(view, 'Single page'));
        click(item(view, 'Two-page spread'));

        expect(onChange.mock.calls).toEqual([
            [ViewMode.SinglePage],
            [ViewMode.Spread],
        ]);
    });

    it('keeps the layout when the current one is clicked again', () => {
        const onChange = vi.fn();
        view = mount(
            <ViewModeToggle
                disabled={false}
                mode={ViewMode.Continuous}
                onChange={onChange}
            />,
        );

        click(item(view, 'Continuous scroll'));

        expect(onChange).not.toHaveBeenCalled();
    });

    it('names the layouts in Persian', () => {
        const onChange = vi.fn();
        view = mount(
            <ViewModeToggle
                disabled={false}
                mode={ViewMode.Continuous}
                onChange={onChange}
            />,
            Locale.Persian,
        );

        click(item(view, 'دو صفحه کنار هم'));

        expect(onChange).toHaveBeenCalledWith(ViewMode.Spread);
    });
});

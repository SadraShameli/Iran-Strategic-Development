import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { ScopeStrip } from '~/components/book/ScopeStrip';
import { Locale } from '~/lib/i18n/Locale';

describe('ScopeStrip', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it.each([
        [Locale.English, 'Only this chapter: pages 5 to 148'],
        [Locale.Persian, 'فقط همین فصل: صفحه ۵ تا ۱۴۸'],
        [Locale.Dutch, 'Alleen dit hoofdstuk: pagina 5 t/m 148'],
    ])('says in %s which pages are shown', (locale, text) => {
        view = mount(
            <ScopeStrip onShowAll={vi.fn()} pages={{ end: 148, start: 5 }} />,
            locale,
        );

        expect(textOf(view.container.querySelector('[role="status"]'))).toBe(
            text,
        );
    });

    it('goes back to every page', () => {
        const onShowAll = vi.fn();
        view = mount(
            <ScopeStrip onShowAll={onShowAll} pages={{ end: 148, start: 5 }} />,
        );
        const button = view.container.querySelector('button');

        expect(textOf(button)).toBe('Show every page');
        click(button);
        expect(onShowAll).toHaveBeenCalledOnce();
    });
});

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeToggle } from '~/components/dashboard/ThemeToggle';
import { LanguageMenu } from '~/components/i18n/LanguageMenu';
import { Locale } from '~/lib/i18n/Locale';

import { mount, type Mounted, press } from '../dom';

vi.mock('next-themes', () => ({
    useTheme: () => ({ setTheme: vi.fn(), theme: 'system' }),
}));

const shown: Mounted[] = [];

function openMenu(menu: React.ReactElement): HTMLElement[] {
    const view = mount(menu, Locale.Persian);
    shown.push(view);
    press(view.container.querySelector('button'), 'Enter');
    return [
        ...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
    ];
}

afterEach(() => {
    for (const view of shown.splice(0)) view.unmount();
    document.body.replaceChildren();
});

describe('menus with one choice', () => {
    it.each([
        ['theme', <ThemeToggle key="theme" />, 'هماهنگ با سیستم'],
        ['language', <LanguageMenu key="language" />, 'فارسی'],
    ])('mark the current %s with a check', (_, menu, current) => {
        const items = openMenu(menu);
        const marked = items.filter((item) =>
            item.querySelector('.lucide-check'),
        );
        expect(marked.map((item) => item.textContent)).toEqual([current]);
        expect(document.querySelector('.lucide-circle')).toBeNull();
    });

    it('keep the checks of all languages on one side', () => {
        const items = openMenu(<LanguageMenu />);
        expect(items.map((item) => item.getAttribute('dir'))).toEqual([
            null,
            null,
            null,
        ]);
        expect(
            items.map((item) =>
                item.querySelector('[lang]')?.getAttribute('dir'),
            ),
        ).toEqual(['rtl', 'ltr', 'ltr']);
    });
});

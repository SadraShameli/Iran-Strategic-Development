import { afterEach, describe, expect, it, vi } from 'vitest';

import { SearcherProvider } from '~/components/search/SearcherProvider';
import {
    SearchButton,
    SearchField,
    SearchPaletteProvider,
} from '~/components/search/SearchPalette';
import { SidebarProvider } from '~/components/ui/sidebar';
import { Locale } from '~/lib/i18n/Locale';

import {
    click,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
    type,
} from '../dom';
import { sampleSnapshot } from '../fixtures';
import { seededSnapshotClient, WithSnapshot } from '../seededSnapshot';

const push = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

function dialog(): Element | null {
    return document.body.querySelector('[role="dialog"]');
}

function input(): HTMLInputElement | null {
    return document.body.querySelector('[cmdk-input]');
}

describe('SearchPaletteProvider', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        push.mockReset();
    });

    async function render(locale = Locale.English): Promise<HTMLElement> {
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <SearcherProvider>
                    <SearchPaletteProvider>
                        <SidebarProvider>
                            <SearchField />
                            <SearchButton className="compact" />
                        </SidebarProvider>
                    </SearchPaletteProvider>
                </SearcherProvider>
            </WithSnapshot>,
            locale,
        );
        return view.container;
    }

    it.each([
        [Locale.English, 'Search the book', 'Search the book…'],
        [Locale.Persian, 'جست‌وجو در کتاب', 'جست‌وجو در کتاب…'],
    ])(
        'opens one palette from the field and from the button in %s',
        async (locale, label, placeholder) => {
            const page = await render(locale);
            const triggers = [
                ...page.querySelectorAll(
                    `button[aria-label="${CSS.escape(label)}"]`,
                ),
            ];
            expect(triggers).toHaveLength(2);
            expect(textOf(triggers[0])).toContain(placeholder);
            expect(dialog()).toBeNull();

            for (const trigger of triggers) {
                click(trigger);
                expect(textOf(dialog()?.querySelector('h2'))).toBe(label);
                expect(
                    document.body.querySelectorAll('[role="dialog"]'),
                ).toHaveLength(1);
                press(input(), 'Escape');
                await settle();
                expect(dialog()).toBeNull();
            }
        },
    );

    it('shows its shortcut left to right in Persian', async () => {
        const page = await render(Locale.Persian);
        const keys = page.querySelector('[data-slot="kbd-group"]');

        expect(keys?.getAttribute('dir')).toBe('ltr');
        expect(textOf(keys)).toMatch(/K$/u);
    });

    it.each([
        ['Control', { ctrlKey: true }],
        ['Command', { metaKey: true }],
    ])('opens and closes with %s and K', async (_, modifier) => {
        await render();

        press(document.body, 'k');
        expect(dialog()).toBeNull();
        press(document.body, 'k', modifier);
        expect(dialog()).not.toBeNull();
        press(document.body, 'K', modifier);
        await settle();

        expect(dialog()).toBeNull();
    });

    it('searches the book it has and closes on the way to a result', async () => {
        const page = await render();
        click(page.querySelector('button.compact'));

        type(input(), 'آینده');
        await settle(200);
        press(input(), 'Enter');
        await settle();

        expect(push).toHaveBeenCalledWith(
            `/book?page=12&q=${encodeURIComponent('آینده')}`,
        );
        expect(dialog()).toBeNull();
    });
});

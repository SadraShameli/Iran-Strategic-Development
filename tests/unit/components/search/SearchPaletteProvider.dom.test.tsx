import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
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
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { PdfViewerController } from '~/components/book/viewer/PdfViewerController';
import {
    usePublishViewerController,
    ViewerProvider,
} from '~/components/book/ViewerProvider';
import { SearcherProvider } from '~/components/search/SearcherProvider';
import {
    SearchButton,
    SearchField,
    searchPalette,
    SearchPaletteProvider,
} from '~/components/search/SearchPalette';
import { SidebarProvider } from '~/components/ui/sidebar';
import { Locale } from '~/lib/i18n/Locale';

const push = vi.hoisted(() => vi.fn());
const address = vi.hoisted(() => ({ pathname: '/dashboard' }));

vi.mock('next/navigation', () => ({
    usePathname: () => address.pathname,
    useRouter: () => ({ push }),
}));

function buttonsNamed(page: Element, name: string): HTMLButtonElement[] {
    return [...page.querySelectorAll('button')].filter((button) =>
        (button.getAttribute('aria-label') ?? textOf(button)).startsWith(name),
    );
}

function dialog(): Element | null {
    return document.body.querySelector('[role="dialog"]');
}

function input(): HTMLInputElement | null {
    return document.body.querySelector('[cmdk-input]');
}

function OpenBook({ viewer }: Readonly<{ viewer: PdfViewerController }>) {
    usePublishViewerController(viewer);
    return null;
}

describe('SearchPaletteProvider', () => {
    let view: Mounted | undefined;

    beforeAll(() => searchPalette.load());

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        push.mockReset();
        address.pathname = '/dashboard';
        globalThis.history.replaceState(null, '', '/');
    });

    async function render(
        locale = Locale.English,
        viewer?: PdfViewerController,
    ): Promise<HTMLElement> {
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <SearcherProvider>
                    <ViewerProvider>
                        {viewer ? <OpenBook viewer={viewer} /> : null}
                        <SearchPaletteProvider>
                            <SidebarProvider>
                                <SearchField />
                                <SearchButton className="compact" />
                            </SidebarProvider>
                        </SearchPaletteProvider>
                    </ViewerProvider>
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
            const triggers = buttonsNamed(page, label);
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

    it('steps back on the search page but keeps its shortcut', async () => {
        address.pathname = '/search';
        const page = await render();

        expect(page.querySelector('button.compact')).toBeNull();
        expect(buttonsNamed(page, 'Search the book')).toHaveLength(0);
        press(document.body, 'k', { metaKey: true });
        expect(dialog()).not.toBeNull();
    });

    it('returns the focus to the button that opened it', async () => {
        const page = await render();
        const opener = page.querySelector<HTMLElement>('button.compact');
        click(opener);
        await settle();
        expect(document.activeElement).toBe(input());

        press(input(), 'Escape');
        await settle();

        expect(document.activeElement).toBe(opener);
    });

    it('leaves the focus alone when nothing had it', async () => {
        const page = await render();
        const trigger = document.createElement('button');
        trigger.dataset.slot = 'sidebar-trigger';
        page.append(trigger);

        press(document.body, 'k', { metaKey: true });
        await settle();
        press(input(), 'Escape');
        await settle();

        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(document.body);
    });

    it('goes to the menu button when the drawer it came from is gone', async () => {
        const page = await render();
        const trigger = document.createElement('button');
        trigger.dataset.slot = 'sidebar-trigger';
        const inDrawer = document.createElement('button');
        page.append(trigger, inDrawer);

        focus(inDrawer);
        press(document.body, 'k', { metaKey: true });
        await settle();
        inDrawer.remove();
        press(input(), 'Escape');
        await settle();

        expect(document.activeElement).toBe(trigger);
    });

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

    it.each([
        ['the page and words on screen', '/en/book?page=12&q=آینده', [12]],
        ['another page', '/book?page=11&q=آینده', []],
        ['other words', '/book?page=12&q=باغ', []],
    ])('tells the open book about a result for %s', async (_, shown, asked) => {
        const viewer = new PdfViewerController(document.createElement('div'), {
            createStage: () => {
                throw new Error('not used');
            },
        });
        const onAskAgain = vi.fn<(page: number) => void>();
        viewer.onAskAgain(onAskAgain);
        globalThis.history.replaceState(null, '', shown);
        const page = await render(Locale.English, viewer);
        click(page.querySelector('button.compact'));

        type(input(), 'آینده');
        await settle(200);
        press(input(), 'Enter');
        await settle();

        expect(onAskAgain.mock.calls.flat()).toEqual(asked);
        expect(push).toHaveBeenCalledTimes(1);
    });
});

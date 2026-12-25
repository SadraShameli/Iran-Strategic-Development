import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OutlineNavigator } from '~/components/dashboard/OutlineNavigator';
import { SearcherProvider } from '~/components/search/SearcherProvider';
import {
    SearchButton,
    SearchPaletteProvider,
} from '~/components/search/SearchPalette';
import { SidebarProvider, useSidebar } from '~/components/ui/sidebar';

import { click, mount, type Mounted, press, settle } from './dom';
import { sampleSnapshot } from './fixtures';
import { seededSnapshotClient, WithSnapshot } from './seededSnapshot';

vi.mock('next/navigation', () => ({
    usePathname: () => '/dashboard',
    useRouter: () => ({ push: vi.fn() }),
}));

function dialogs(): number {
    return document.body.querySelectorAll('[role="dialog"]').length;
}

function sidebar(page: HTMLElement): string {
    return page.querySelector('output')?.textContent ?? '';
}

function SidebarState() {
    return <output>{useSidebar().state}</output>;
}

describe('shortcuts of the dashboard', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    async function render(): Promise<HTMLElement> {
        const client = await seededSnapshotClient(sampleSnapshot());
        view = mount(
            <WithSnapshot client={client}>
                <SearcherProvider>
                    <SearchPaletteProvider>
                        <SidebarProvider>
                            <SidebarState />
                            <SearchButton className="compact" />
                            <OutlineNavigator />
                        </SidebarProvider>
                    </SearchPaletteProvider>
                </SearcherProvider>
            </WithSnapshot>,
        );
        return view.container;
    }

    it.each([
        ['the search palette', 'ن', 'KeyK'],
        ['the outline', 'ت', 'KeyJ'],
    ])('opens %s with a Persian layout', async (_, key, code) => {
        await render();
        press(document.body, key, { code, ctrlKey: true });
        expect(dialogs()).toBe(1);
    });

    it('folds the sidebar with a Persian layout', async () => {
        const page = await render();
        press(document.body, 'ذ', { code: 'KeyB', ctrlKey: true });
        expect(sidebar(page)).toBe('collapsed');
    });

    it.each(['shiftKey', 'altKey'])(
        'leaves the letters alone together with %s',
        async (modifier) => {
            const page = await render();
            for (const [key, code] of [
                ['b', 'KeyB'],
                ['j', 'KeyJ'],
                ['k', 'KeyK'],
            ] as const) {
                press(document.body, key, {
                    code,
                    ctrlKey: true,
                    [modifier]: true,
                });
            }
            expect(dialogs()).toBe(0);
            expect(sidebar(page)).toBe('expanded');
        },
    );

    it('leaves alone what the editor already handled', async () => {
        const page = await render();
        const editor = document.createElement('textarea');
        editor.addEventListener('keydown', (event) => {
            event.preventDefault();
        });
        act(() => {
            document.body.append(editor);
        });
        for (const key of ['b', 'j', 'k']) {
            press(editor, key, { ctrlKey: true });
        }
        expect(dialogs()).toBe(0);
        expect(sidebar(page)).toBe('expanded');
    });

    it('closes the palette from its own field', async () => {
        const page = await render();
        click(page.querySelector('button.compact'));
        press(document.body.querySelector('[cmdk-input]'), 'k', {
            ctrlKey: true,
        });
        await settle();
        expect(dialogs()).toBe(0);
    });
});

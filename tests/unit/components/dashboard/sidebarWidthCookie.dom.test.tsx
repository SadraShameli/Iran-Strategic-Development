import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, press, settle } from '~tests/unit/components/dom';

import { SidebarResizeHandle } from '~/components/dashboard/SidebarResizeHandle';
import { SidebarProvider } from '~/components/ui/sidebar';

describe('the sidebar width without cookieStore', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        vi.stubGlobal('cookieStore', undefined);
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.cookie = 'sidebar-width=; path=/; max-age=0';
        vi.unstubAllGlobals();
    });

    async function handle(): Promise<Element | null> {
        view = mount(
            <SidebarProvider>
                <SidebarResizeHandle />
            </SidebarProvider>,
        );
        await settle();
        return view.container.querySelector('[role="slider"]');
    }

    it('is remembered for the next visit', async () => {
        press(await handle(), 'ArrowRight');
        await settle();
        expect(document.cookie).toContain('sidebar-width=304');
        view?.unmount();

        const slider = await handle();
        expect(slider?.getAttribute('aria-valuenow')).toBe('304');
    });

    it('is read from among other cookies', async () => {
        document.cookie = 'last-sidebar-width=250; path=/';
        document.cookie = 'sidebar-width=400; path=/';

        const slider = await handle();
        expect(slider?.getAttribute('aria-valuenow')).toBe('400');
    });
});

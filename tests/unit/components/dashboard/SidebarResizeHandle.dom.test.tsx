import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { SidebarResizeHandle } from '~/components/dashboard/SidebarResizeHandle';
import { SidebarProvider } from '~/components/ui/sidebar';
import { Locale } from '~/lib/i18n/Locale';

function drag(view: Mounted, clientX: number): void {
    const handle = handleOf(view);
    handle.setPointerCapture = vi.fn();
    vi.spyOn(wrapperOf(view), 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 1200, 800),
    );
    act(() => {
        for (const type of [
            'pointerdown',
            'pointermove',
            'lostpointercapture',
        ]) {
            handle.dispatchEvent(
                new PointerEvent(type, { bubbles: true, clientX }),
            );
        }
    });
}

function handleOf(view: Mounted): HTMLElement {
    const handle = view.container.querySelector<HTMLElement>(
        ':scope [role="slider"]',
    );
    if (!handle) throw new Error('no resize handle');
    return handle;
}

async function mountHandle(locale = Locale.English): Promise<Mounted> {
    const mounted = mount(
        <SidebarProvider>
            <SidebarResizeHandle />
        </SidebarProvider>,
        locale,
    );
    await act(async () => {
        await Promise.resolve();
    });
    return mounted;
}

function pressArrow(handle: HTMLElement, key: string): void {
    act(() => {
        handle.dispatchEvent(
            new KeyboardEvent('keydown', { bubbles: true, key }),
        );
    });
}

function wrapperOf(view: Mounted): HTMLElement {
    const wrapper = view.container.querySelector<HTMLElement>(
        ':scope [data-slot="sidebar-wrapper"]',
    );
    if (!wrapper) throw new Error('no sidebar wrapper');
    return wrapper;
}

describe('SidebarResizeHandle', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.cookie = 'sidebar-width=; path=/; max-age=0';
    });

    it('widens and narrows the sidebar with the arrow keys and remembers the width', async () => {
        view = await mountHandle();
        const handle = handleOf(view);

        pressArrow(handle, 'ArrowRight');
        expect(wrapperOf(view).style.getPropertyValue('--sidebar-width')).toBe(
            'min(304px, 50vw)',
        );
        expect(document.cookie).toContain('sidebar-width=304');

        pressArrow(handle, 'ArrowLeft');
        pressArrow(handle, 'ArrowLeft');
        expect(wrapperOf(view).style.getPropertyValue('--sidebar-width')).toBe(
            'min(272px, 50vw)',
        );
    });

    it('mirrors the arrow keys when the page reads right to left', async () => {
        view = await mountHandle(Locale.Persian);
        const handle = handleOf(view);
        expect(handle.getAttribute('aria-label')).toBe('پهنای نوار کناری');

        pressArrow(handle, 'ArrowLeft');
        expect(handle.getAttribute('aria-valuenow')).toBe('304');

        pressArrow(handle, 'ArrowRight');
        pressArrow(handle, 'ArrowRight');
        expect(handle.getAttribute('aria-valuenow')).toBe('272');
    });

    it.each([
        [Locale.English, 400],
        [Locale.Persian, 800],
    ])(
        'measures a drag from the side the sidebar sits on in %s',
        async (locale, clientX) => {
            view = await mountHandle(locale);

            drag(view, clientX);

            expect(handleOf(view).getAttribute('aria-valuenow')).toBe('400');
            expect(document.cookie).toContain('sidebar-width=400');
        },
    );

    it('keeps the browser from dragging a link away during a quick pull', async () => {
        view = await mountHandle();
        const press = new MouseEvent('mousedown', {
            bubbles: true,
            cancelable: true,
        });

        handleOf(view).dispatchEvent(press);

        expect(press.defaultPrevented).toBe(true);
    });

    it('ends the pull however the browser takes the pointer away', async () => {
        view = await mountHandle();

        drag(view, 400);

        expect(wrapperOf(view).dataset.resizing).toBeUndefined();
        expect(document.cookie).toContain('sidebar-width=400');
    });

    it('never goes below the minimum width', async () => {
        view = await mountHandle();
        const handle = handleOf(view);

        for (let press = 0; press < 20; press += 1) {
            pressArrow(handle, 'ArrowLeft');
        }

        expect(handle.getAttribute('aria-valuenow')).toBe('224');
    });

    it('shows the width kept in the cookie and goes on from there', async () => {
        document.cookie = 'sidebar-width=400; path=/';
        view = await mountHandle();
        expect(handleOf(view).getAttribute('aria-valuenow')).toBe('400');

        pressArrow(handleOf(view), 'ArrowRight');

        expect(handleOf(view).getAttribute('aria-valuenow')).toBe('416');
        expect(document.cookie).toContain('sidebar-width=416');
    });

    it('goes on with the keys from the width it was pulled to', async () => {
        view = await mountHandle();
        drag(view, 400);

        pressArrow(handleOf(view), 'ArrowLeft');

        expect(handleOf(view).getAttribute('aria-valuenow')).toBe('384');
        expect(document.cookie).toContain('sidebar-width=384');
    });
});

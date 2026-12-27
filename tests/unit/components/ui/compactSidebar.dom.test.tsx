import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    settle,
} from '~tests/unit/components/dom';

import {
    Sidebar,
    SidebarProvider,
    SidebarTrigger,
} from '~/components/ui/sidebar';

function render(width: number, height: number): Mounted {
    vi.stubGlobal('matchMedia', (query: string) => ({
        addEventListener: vi.fn(),
        matches: query.split(',').some((part) => {
            const [, sign, value, unit] =
                /(<|:) ?(\d+)(rem|px)/u.exec(part) ?? [];
            const limit = Number(value) * (unit === 'rem' ? 16 : 1);
            const size = part.includes('height') ? height : width;
            return sign === ':' ? size <= limit : size < limit;
        }),
        removeEventListener: vi.fn(),
    }));
    return mount(
        <SidebarProvider defaultOpen>
            <Sidebar collapsible="icon" />
            <SidebarTrigger />
        </SidebarProvider>,
    );
}

function stateOf(view: Mounted): string | undefined {
    return view.container.querySelector<HTMLElement>(
        ':scope [data-slot="sidebar"][data-state]',
    )?.dataset.state;
}

describe('the sidebar at the start', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.cookie = 'sidebar_state=; path=/; max-age=0';
    });

    it.each([
        [844, 390, 'collapsed'],
        [768, 1024, 'collapsed'],
        [1024, 768, 'expanded'],
        [1440, 900, 'expanded'],
    ])('is right for a screen of %i by %i: %s', (width, height, state) => {
        view = render(width, height);

        expect(stateOf(view)).toBe(state);
    });

    it('opens on a small screen without changing the choice for large ones', () => {
        view = render(844, 390);

        click(view.container.querySelector('[data-sidebar="trigger"]'));

        expect(stateOf(view)).toBe('expanded');
        expect(document.cookie).not.toContain('sidebar_state');
    });

    it('gives the focus back to its button when the drawer of a phone closes', async () => {
        view = render(390, 844);
        const trigger = view.container.querySelector(
            '[data-sidebar="trigger"]',
        );
        click(trigger);
        const drawer = document.body.querySelector('[role="dialog"]');
        expect(drawer?.contains(document.activeElement)).toBe(true);

        press(drawer, 'Escape');
        await settle();

        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(trigger);
    });

    it('remembers the choice on a large screen', () => {
        view = render(1440, 900);

        click(view.container.querySelector('[data-sidebar="trigger"]'));

        expect(document.cookie).toContain('sidebar_state=false');
    });
});

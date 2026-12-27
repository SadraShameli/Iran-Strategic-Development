import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import { WithSnapshot } from '~tests/unit/components/seededSnapshot';

import { BuildStatusBadge } from '~/components/dashboard/BuildStatusBadge';
import { ConnectionBar } from '~/components/dashboard/ConnectionBar';
import { SnapshotClient } from '~/components/snapshot/SnapshotClient';
import { Locale } from '~/lib/i18n/Locale';

const address = vi.hoisted(() => ({ pathname: '/dashboard' }));

vi.mock('next/navigation', () => ({
    usePathname: () => address.pathname,
    useRouter: () => ({ push: vi.fn() }),
}));

function bar(view: Mounted): HTMLElement | null {
    return view.container.querySelector(':scope [data-slot="connection-bar"]');
}

function settleNothing(): void {
    return;
}

describe('the header after the login ended or the connection was lost', () => {
    let view: Mounted | undefined;
    let client: SnapshotClient | undefined;

    beforeEach(() => {
        address.pathname = '/dashboard';
    });

    afterEach(() => {
        client?.stop();
        view?.unmount();
        view = undefined;
        vi.useRealTimers();
    });

    async function render(
        answers: readonly Response[],
        locale = Locale.English,
    ): Promise<Mounted> {
        const left = [...answers];
        const created = new SnapshotClient({
            buildingIntervalMs: 3_600_000,
            fetch: () => Promise.resolve(left.shift() ?? Response.error()),
            idleIntervalMs: 3_600_000,
            url: '/api/book/snapshot',
            visibility: {
                isHidden: () => false,
                onChange: () => settleNothing,
            },
        });
        client = created;
        const mounted = mount(
            <WithSnapshot client={created}>
                <BuildStatusBadge />
                <ConnectionBar />
            </WithSnapshot>,
            locale,
        );
        created.start();
        await settle();
        while (left.length > 0) {
            await created.refresh();
            await settle();
        }
        return mounted;
    }

    it.each([
        [Locale.English, 'Your login has ended', 'Log in'],
        [Locale.Persian, 'مهلت ورود شما تمام شده است', 'ورود'],
        [Locale.Dutch, 'U bent niet meer ingelogd', 'Inloggen'],
    ])(
        'says in the page in %s that the login ended, with a login button',
        async (locale, label, action) => {
            view = await render(
                [
                    Response.json(sampleSnapshot()),
                    new Response(null, { status: 401 }),
                ],
                locale,
            );
            const link = bar(view)?.querySelector('a');

            expect(bar(view)?.getAttribute('role')).toBe('alert');
            expect(textOf(bar(view))).toContain(label);
            expect(textOf(link)).toContain(action);
            expect(link?.getAttribute('href')).toBe('/login');
            expect(link?.getAttribute('target')).toBe('_blank');
        },
    );

    it('explains the icon on a click and leads to the login', async () => {
        view = await render([
            Response.json(sampleSnapshot()),
            new Response(null, { status: 401 }),
        ]);

        const badge = view.container.querySelector('button[data-tone]');
        click(badge);
        const panel = document.body.querySelector(
            '[data-slot="popover-content"]',
        );

        expect(badge?.getAttribute('aria-label')).toContain(
            'Your login has ended',
        );
        expect(panel?.querySelector('a')?.getAttribute('href')).toBe('/login');
    });

    it('waits a moment before it reports a lost connection', async () => {
        view = await render([Response.json(sampleSnapshot())]);
        vi.useFakeTimers();
        await act(async () => {
            await client?.refresh();
        });

        expect(bar(view)).toBeNull();
        act(() => {
            vi.advanceTimersByTime(3000);
        });

        expect(textOf(bar(view))).toContain('No connection.');
        expect(bar(view)?.querySelector('a')).toBeNull();
    });

    it.each([
        ['/dashboard', false],
        ['/research', true],
    ])(
        'does not repeat what the page itself says: %s',
        async (pathname, isShown) => {
            address.pathname = pathname;
            view = await render([new Response(null, { status: 401 })]);

            expect(bar(view) !== null).toBe(isShown);
        },
    );
});

import { act, Activity } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, settle } from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import { WithSnapshot } from '~tests/unit/components/seededSnapshot';

import { EndedLoginGuard } from '~/components/access/EndedLoginGuard';
import { SnapshotClient } from '~/components/snapshot/SnapshotClient';
import { useUnsavedWork } from '~/hooks/unsavedWork';
import { releaseSiteLeave, takeSiteLeave } from '~/lib/access/siteLeave';
import { MEMBER_HEADER } from '~/lib/book/snapshot';

const reload = vi.hoisted(() => vi.fn());
const nameVisitor = vi.hoisted(() => vi.fn());
const place = vi.hoisted(() => ({ pathname: '/research' }));

vi.mock('~/lib/observability/browser-reports', () => ({ nameVisitor }));
vi.mock('~/lib/request/reloadPage', () => ({ reloadPage: reload }));
vi.mock('next/navigation', () => ({
    usePathname: () => place.pathname,
    useRouter: () => ({ push: vi.fn() }),
}));

const MEMBER = 'mina';

const answerFor = (member: string) => () =>
    Response.json(sampleSnapshot(), { headers: { [MEMBER_HEADER]: member } });
const refused = () => new Response(null, { status: 401 });

function Editor({ isUnsaved }: Readonly<{ isUnsaved: boolean }>) {
    useUnsavedWork(() => isUnsaved);
    return null;
}

describe('a private page whose login has ended', () => {
    let answer: () => Response;
    let client: SnapshotClient;
    let view: Mounted | undefined;

    beforeEach(() => {
        answer = answerFor(MEMBER);
        place.pathname = '/research';
        client = new SnapshotClient({
            buildingIntervalMs: 3_600_000,
            fetch: async () => answer(),
            idleIntervalMs: 3_600_000,
            url: '/api/book/snapshot',
            visibility: { isHidden: () => false, onChange: () => vi.fn() },
        });
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        client.stop();
        nameVisitor.mockReset();
        reload.mockReset();
        releaseSiteLeave();
        document.documentElement.hidden = false;
    });

    const page = (
        isUnsaved = false,
        mode: 'hidden' | 'visible' = 'visible',
    ) => (
        <WithSnapshot client={client}>
            <EndedLoginGuard memberId={MEMBER} />
            <Activity mode={mode}>
                <Editor isUnsaved={isUnsaved} />
            </Activity>
        </WithSnapshot>
    );

    async function open(isUnsaved = false): Promise<void> {
        client.start();
        view = mount(page(isUnsaved));
        await settle();
    }

    async function poll(): Promise<void> {
        await act(() => client.refresh());
    }

    async function happens(event: Event): Promise<void> {
        act(() => {
            globalThis.dispatchEvent(event);
        });
        await settle();
    }

    function expectShown(): void {
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    }

    function expectLeft(): void {
        expect(document.documentElement.hidden).toBe(true);
        expect(reload).toHaveBeenCalledTimes(1);
    }

    it('is hidden and loaded again, so that the server leads to the login', async () => {
        await open();
        expectShown();

        answer = refused;
        await poll();

        expectLeft();
        await poll();
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('names its member in reports only while the login lasts', async () => {
        await open();
        expect(nameVisitor.mock.calls).toEqual([[MEMBER]]);

        answer = refused;
        await poll();
        expect(nameVisitor).toHaveBeenLastCalledWith(null);
    });

    it('names nobody once somebody else is logged in, or it is closed', async () => {
        await open();
        answer = answerFor('omid');
        await poll();
        expect(nameVisitor).toHaveBeenLastCalledWith(null);
        expect(nameVisitor).not.toHaveBeenCalledWith('omid');

        nameVisitor.mockReset();
        view?.unmount();
        view = undefined;
        expect(nameVisitor.mock.calls).toEqual([[null]]);
    });

    it('stays without a connection, because offline is not logged out', async () => {
        await open();

        for (const failing of [
            () => {
                throw new TypeError('Failed to fetch');
            },
            () => new Response(null, { status: 500 }),
        ]) {
            answer = failing;
            await poll();
            await happens(new PopStateEvent('popstate'));
        }

        expectShown();
    });

    it.each([
        ['Back or Forward', () => new PopStateEvent('popstate')],
        ['a return to the window', () => new Event('focus')],
        [
            'a page from the memory of the browser',
            () =>
                Object.assign(new Event('pageshow'), {
                    persisted: true,
                }),
        ],
    ])('is asked for at once after %s', async (_, event) => {
        await open();
        answer = refused;

        await happens(event());

        expectLeft();
    });

    it('never disappears while a text on it is not saved', async () => {
        await open(true);
        answer = refused;

        await poll();
        await happens(new PopStateEvent('popstate'));
        await happens(new Event('focus'));
        await happens(
            Object.assign(new Event('pageshow'), { persisted: true }),
        );

        expectShown();
    });

    it('is hidden once the reader has left the unsaved text for another page', async () => {
        await open(true);
        answer = refused;
        await poll();
        expectShown();

        place.pathname = '/book';
        view?.rerender(page(true, 'hidden'));
        await settle();

        expectLeft();
    });

    it('is loaded again for another account, but not over an unsaved text', async () => {
        await open(true);
        answer = answerFor('omid');
        await poll();
        expectShown();

        view?.rerender(page(false));
        await happens(new PopStateEvent('popstate'));

        expectLeft();
    });

    it('does not get in the way of logging out', async () => {
        await open();
        takeSiteLeave();
        answer = refused;

        await poll();

        expectShown();
    });
});

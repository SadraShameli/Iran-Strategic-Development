import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import {
    SnapshotClient,
    SnapshotStatus,
} from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { LoadState } from '~/hooks/useLoaded';
import { useResearchIndex } from '~/hooks/useResearchIndex';
import { FailureKind } from '~/lib/request/requestFailure';

const latest: { loaded?: ReturnType<typeof useResearchIndex> } = {};

function Research() {
    latest.loaded = useResearchIndex();
    return null;
}

describe('when the login has ended', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.unstubAllGlobals();
    });

    it('keeps the book on the page and goes on after a new login', async () => {
        const answers = [
            Response.json(sampleSnapshot()),
            new Response(null, { status: 401 }),
            Response.json(sampleSnapshot()),
        ];
        const client = new SnapshotClient({
            buildingIntervalMs: 3_600_000,
            fetch: () => Promise.resolve(answers.shift() ?? Response.error()),
            idleIntervalMs: 3_600_000,
            url: '/api/book/snapshot',
            visibility: { isHidden: () => true, onChange: () => vi.fn() },
        });
        client.start();
        await client.refresh();

        await client.refresh();
        expect(client.getState().status).toBe(SnapshotStatus.SignedOut);
        expect(client.getState().snapshot).not.toBeNull();
        await client.refresh();

        expect(client.getState().status).toBe(SnapshotStatus.Ready);
        client.stop();
    });

    it('leads to the login in a new tab', () => {
        view = mount(<SnapshotEmptyState status={SnapshotStatus.SignedOut} />);

        expect(textOf(view.container)).toContain('Your login has ended');
        const link = view.container.querySelector('a');
        expect(link?.getAttribute('href')).toBe('/login');
        expect(link?.getAttribute('target')).toBe('_blank');
    });

    it.each([
        [401, true],
        [500, false],
    ])(
        'tells the research with status %i apart: %s',
        async (status, isEnded) => {
            vi.stubGlobal('fetch', () =>
                Promise.resolve(new Response(null, { status })),
            );
            view = mount(<Research />);
            await settle();

            expect(latest.loaded).toMatchObject({
                failure: {
                    kind: isEnded ? FailureKind.SignedOut : FailureKind.Broken,
                },
                state: LoadState.Failed,
            });
        },
    );
});

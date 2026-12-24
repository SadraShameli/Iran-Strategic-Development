import { describe, expect, it, type Mock, vi } from 'vitest';

import type { ThumbnailTask } from '~/components/book/viewer/types';

import { ThumbnailScheduler } from '~/components/book/viewer/ThumbnailScheduler';

interface FakeRender {
    readonly cancel: Mock<() => void>;
    readonly fail: () => void;
    readonly finish: () => void;
    readonly start: Mock<() => ThumbnailTask>;
}

function fakeRender(): FakeRender {
    const { promise, reject, resolve } = Promise.withResolvers<undefined>();
    const cancel = vi.fn(() => {
        reject(new Error('Rendering cancelled'));
    });
    return {
        cancel,
        fail: () => {
            reject(new Error('page is broken'));
        },
        finish: () => {
            resolve(undefined);
        },
        start: vi.fn(() => ({ cancel, promise })),
    };
}

async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('ThumbnailScheduler', () => {
    it('renders at most two thumbnails at once, in order', async () => {
        const scheduler = new ThumbnailScheduler(2);
        const renders = [fakeRender(), fakeRender(), fakeRender()];

        for (const render of renders) scheduler.schedule(render.start);

        expect(renders.map((render) => render.start.mock.calls.length)).toEqual(
            [1, 1, 0],
        );
        renders[0]?.finish();
        await settle();
        expect(renders[2]?.start).toHaveBeenCalledTimes(1);
    });

    it('never starts a thumbnail that scrolled away while waiting', async () => {
        const scheduler = new ThumbnailScheduler(1);
        const [first, waiting] = [fakeRender(), fakeRender()];
        scheduler.schedule(first.start);
        const cancel = scheduler.schedule(waiting.start);

        cancel();
        first.finish();
        await settle();

        expect(waiting.start).not.toHaveBeenCalled();
    });

    it('cancels a running render and frees its slot', async () => {
        const scheduler = new ThumbnailScheduler(1);
        const [running, next] = [fakeRender(), fakeRender()];
        const cancel = scheduler.schedule(running.start);
        scheduler.schedule(next.start);

        cancel();
        await settle();

        expect(running.cancel).toHaveBeenCalledTimes(1);
        expect(next.start).toHaveBeenCalledTimes(1);
    });

    it('moves on after a page fails to render', async () => {
        const scheduler = new ThumbnailScheduler(1);
        const [broken, next] = [fakeRender(), fakeRender()];
        scheduler.schedule(broken.start);
        scheduler.schedule(next.start);

        broken.fail();
        await settle();

        expect(next.start).toHaveBeenCalledTimes(1);
    });

    it('does nothing when a finished render is cancelled', async () => {
        const scheduler = new ThumbnailScheduler(1);
        const done = fakeRender();
        const cancel = scheduler.schedule(done.start);
        done.finish();
        await settle();

        cancel();

        expect(done.cancel).not.toHaveBeenCalled();
    });
});

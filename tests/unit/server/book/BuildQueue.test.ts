import { describe, expect, it, vi } from 'vitest';

import { type BuildInfo, BuildState } from '~/lib/book/snapshot';
import { BuildQueue } from '~/server/book/BuildQueue';

function buildNamed(sourceSha: string): BuildInfo {
    return {
        diagnostics: [],
        durationMs: 1,
        finishedAt: '2026-12-01T08:00:00.000Z',
        sourceSha,
        state: BuildState.Succeeded,
    };
}

function heldBuild(name: string) {
    const { promise, reject, resolve } = Promise.withResolvers<BuildInfo>();
    return {
        build: vi.fn(() => promise),
        fail: reject,
        finish: () => {
            resolve(buildNamed(name));
        },
    };
}

describe('BuildQueue', () => {
    it('builds at once when nothing is building', async () => {
        const queue = new BuildQueue();
        expect(queue.isBusy).toBe(false);

        const building = queue.request(() =>
            Promise.resolve(buildNamed('first')),
        );

        expect(queue.isBusy).toBe(true);
        await expect(building).resolves.toEqual(buildNamed('first'));
        expect(queue.isBusy).toBe(false);
    });

    it('runs one build at a time and lets everyone who asks meanwhile share the next one', async () => {
        const queue = new BuildQueue();
        const first = heldBuild('first');
        const second = heldBuild('second');
        const third = vi.fn(() => Promise.resolve(buildNamed('third')));

        const running = queue.request(first.build);
        await vi.waitFor(() => {
            expect(first.build).toHaveBeenCalledOnce();
        });
        const waiting = [
            queue.request(second.build),
            queue.request(third),
            queue.request(third),
        ];
        expect(second.build).not.toHaveBeenCalled();
        first.finish();
        await expect(running).resolves.toEqual(buildNamed('first'));
        await vi.waitFor(() => {
            expect(second.build).toHaveBeenCalledOnce();
        });
        second.finish();

        await expect(Promise.all(waiting)).resolves.toEqual([
            buildNamed('second'),
            buildNamed('second'),
            buildNamed('second'),
        ]);
        expect(third).not.toHaveBeenCalled();
        expect(queue.isBusy).toBe(false);
    });

    it('starts a new build for a request that comes while the last one is already reading the book', async () => {
        const queue = new BuildQueue();
        const first = heldBuild('first');
        const running = queue.request(first.build);
        await vi.waitFor(() => {
            expect(first.build).toHaveBeenCalledOnce();
        });

        const later = queue.request(() => Promise.resolve(buildNamed('later')));
        first.finish();

        await expect(running).resolves.toEqual(buildNamed('first'));
        await expect(later).resolves.toEqual(buildNamed('later'));
    });

    it('goes on after a build that failed', async () => {
        const queue = new BuildQueue();
        const broken = heldBuild('broken');
        const failing = queue.request(broken.build);
        await vi.waitFor(() => {
            expect(broken.build).toHaveBeenCalledOnce();
        });
        const next = queue.request(() => Promise.resolve(buildNamed('next')));
        broken.fail(new Error('disk full'));

        await expect(failing).rejects.toThrow('disk full');
        await expect(next).resolves.toEqual(buildNamed('next'));
        expect(queue.isBusy).toBe(false);
    });
});

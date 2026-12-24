import { describe, expect, it, vi } from 'vitest';

import { type TurnRequest, TypstTurns } from '~/server/book/TypstTurns';

function track() {
    const turns = new TypstTurns();
    const started: string[] = [];
    const finish = new Map<string, () => void>();
    const take = (name: string, request: TurnRequest = {}): Promise<string> =>
        turns.take(request, async () => {
            started.push(name);
            await new Promise<void>((resolve) => {
                finish.set(name, resolve);
            });
            return name;
        });
    const end = async (name: string): Promise<void> => {
        await vi.waitFor(() => {
            expect(finish.has(name)).toBe(true);
        });
        finish.get(name)?.();
    };
    return { end, started, take, turns };
}

describe('TypstTurns', () => {
    it('runs one at a time, builds before everything that already waits', async () => {
        const { end, started, take } = track();
        const all = [
            take('search'),
            take('export'),
            take('second export'),
            take('build', { isUrgent: true }),
            take('second build', { isUrgent: true }),
        ];
        const order = [
            'search',
            'build',
            'second build',
            'export',
            'second export',
        ];
        for (const [index, name] of order.entries()) {
            await vi.waitFor(() => {
                expect(started).toEqual(order.slice(0, index + 1));
            });
            await end(name);
        }

        await expect(Promise.all(all)).resolves.toHaveLength(5);
    });

    it('passes the turn on when the work fails', async () => {
        const { turns } = track();
        const failing = turns.take({}, () =>
            Promise.reject(new Error('typst crashed')),
        );
        const next = turns.take({}, () => Promise.resolve('next'));

        await expect(failing).rejects.toThrow('typst crashed');
        await expect(next).resolves.toBe('next');
    });

    it('drops a request nobody waits for any more, without running it', async () => {
        const { end, started, take } = track();
        const { abort, signal } = abortable();
        const running = take('running');
        const abandoned = take('abandoned', { signal });
        const last = take('last');

        abort();
        await expect(abandoned).rejects.toMatchObject({ name: 'AbortError' });
        await end('running');
        await end('last');

        await expect(Promise.all([running, last])).resolves.toEqual([
            'running',
            'last',
        ]);
        expect(started).toEqual(['running', 'last']);
    });

    it('lets work that has started finish, even when nobody waits any more', async () => {
        const { end, take } = track();
        const { abort, signal } = abortable();
        const running = take('running');
        const second = take('second', { signal });
        await end('running');
        await running;
        abort();
        await end('second');

        await expect(second).resolves.toBe('second');
    });

    it('never starts for a request that was already given up', async () => {
        const { turns } = track();
        const work = vi.fn(() => Promise.resolve());

        await expect(
            turns.take({ signal: AbortSignal.abort() }, work),
        ).rejects.toMatchObject({ name: 'AbortError' });
        expect(work).not.toHaveBeenCalled();
        await expect(
            turns.take({}, () => Promise.resolve('free')),
        ).resolves.toBe('free');
    });

    it('is shared by the whole process', () => {
        expect(TypstTurns.shared()).toBe(TypstTurns.shared());
    });
});

function abortable() {
    const controller = new AbortController();
    return {
        abort: () => {
            controller.abort();
        },
        signal: controller.signal,
    };
}

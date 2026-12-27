import { describe, expect, it, vi } from 'vitest';

import { LazyPart, PartState } from '~/lib/request/LazyPart';

describe('a part of the site that loads on demand', () => {
    it('is fetched once, however often it is asked for', async () => {
        const fetchPart = vi.fn(() => Promise.resolve('reader'));
        const part = new LazyPart(fetchPart);
        expect(fetchPart).not.toHaveBeenCalled();
        expect(part.getCurrent().state).toBe(PartState.Loading);

        await Promise.all([part.load(), part.load()]);
        await part.load();

        expect(fetchPart).toHaveBeenCalledTimes(1);
        expect(part.getCurrent()).toEqual({
            part: 'reader',
            state: PartState.Ready,
        });
    });

    it('says that it failed and tries again the next time', async () => {
        const fetchPart = vi
            .fn<() => Promise<string>>()
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce('reader');
        const part = new LazyPart(fetchPart);
        const states: PartState[] = [];
        const stop = part.subscribe(() => {
            states.push(part.getCurrent().state);
        });

        await part.load();
        await part.load();
        stop();

        expect(states).toEqual([
            PartState.Failed,
            PartState.Loading,
            PartState.Ready,
        ]);
    });
});

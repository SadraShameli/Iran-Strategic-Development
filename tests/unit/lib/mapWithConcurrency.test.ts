import { describe, expect, it } from 'vitest';

import { mapWithConcurrency } from '~/lib/mapWithConcurrency';

function delay(milliseconds: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

describe('mapWithConcurrency', () => {
    it('keeps results in input order even when later items finish first', async () => {
        const results = await mapWithConcurrency(
            [30, 10, 20],
            3,
            async (wait, index) => {
                await delay(wait);
                return `${index}:${wait}`;
            },
        );

        expect(results).toEqual(['0:30', '1:10', '2:20']);
    });

    it('never runs more than the given number of tasks at once', async () => {
        let running = 0;
        let peak = 0;

        await mapWithConcurrency(
            Array.from({ length: 20 }, (_, i) => i),
            4,
            async () => {
                running++;
                peak = Math.max(peak, running);
                await delay(2);
                running--;
            },
        );

        expect(peak).toBe(4);
    });

    it('handles an empty list and more workers than items', async () => {
        await expect(mapWithConcurrency([], 8, async () => 1)).resolves.toEqual(
            [],
        );
        await expect(
            mapWithConcurrency(['a'], 8, async (item) => item),
        ).resolves.toEqual(['a']);
    });

    it('runs one at a time when the concurrency is not positive', async () => {
        let running = 0;
        let peak = 0;

        await mapWithConcurrency([1, 2, 3], 0, async () => {
            running++;
            peak = Math.max(peak, running);
            await delay(1);
            running--;
        });

        expect(peak).toBe(1);
    });

    it('rejects with the first error', async () => {
        await expect(
            mapWithConcurrency([1, 2, 3], 2, async (item) => {
                if (item === 2) throw new Error('bad document');
                return item;
            }),
        ).rejects.toThrow('bad document');
    });
});

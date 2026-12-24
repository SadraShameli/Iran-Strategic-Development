import { describe, expect, it, vi } from 'vitest';

import {
    type FrameScheduler,
    PinchBatcher,
} from '~/components/book/viewer/PinchBatcher';

class ManualFrames implements FrameScheduler {
    readonly #callbacks = new Map<number, () => void>();
    #next = 1;

    cancel(handle: number): void {
        this.#callbacks.delete(handle);
    }

    get pending(): number {
        return this.#callbacks.size;
    }

    request(callback: () => void): number {
        const handle = this.#next;
        this.#next += 1;
        this.#callbacks.set(handle, callback);
        return handle;
    }

    run(): void {
        const callbacks = this.#callbacks.values().toArray();
        this.#callbacks.clear();
        for (const callback of callbacks) callback();
    }
}

describe('PinchBatcher', () => {
    it('folds every wheel event of a frame into one zoom at the latest pointer', () => {
        const frames = new ManualFrames();
        const apply = vi.fn();
        const batcher = new PinchBatcher(apply, frames);

        batcher.add(1.1, { x: 10, y: 20 });
        batcher.add(1.2, { x: 12, y: 24 });

        expect(frames.pending).toBe(1);
        expect(apply).not.toHaveBeenCalled();
        frames.run();

        expect(apply).toHaveBeenCalledTimes(1);
        expect(apply.mock.calls[0]?.[0]).toBeCloseTo(1.32, 9);
        expect(apply.mock.calls[0]?.[1]).toEqual({ x: 12, y: 24 });
    });

    it('starts a fresh batch after each frame', () => {
        const frames = new ManualFrames();
        const apply = vi.fn();
        const batcher = new PinchBatcher(apply, frames);

        batcher.add(2, { x: 1, y: 1 });
        frames.run();
        batcher.add(0.5, { x: 2, y: 2 });
        frames.run();

        expect(apply.mock.calls).toEqual([
            [2, { x: 1, y: 1 }],
            [0.5, { x: 2, y: 2 }],
        ]);
    });

    it('drops a pending batch when disposed', () => {
        const frames = new ManualFrames();
        const apply = vi.fn();
        const batcher = new PinchBatcher(apply, frames);

        batcher.add(1.5, { x: 0, y: 0 });
        batcher.dispose();
        frames.run();

        expect(frames.pending).toBe(0);
        expect(apply).not.toHaveBeenCalled();
    });
});

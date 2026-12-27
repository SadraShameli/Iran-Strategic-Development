import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EarlyAnswer } from '~/lib/request/EarlyAnswer';

describe('an answer that is asked for ahead', () => {
    const ask = vi.fn<(name: string) => Promise<string>>();
    let texts: EarlyAnswer<string>;

    beforeEach(() => {
        vi.useFakeTimers();
        let count = 0;
        ask.mockReset();
        ask.mockImplementation(async (name) => {
            count += 1;
            return `${name} ${String(count)}`;
        });
        texts = new EarlyAnswer(ask);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('is used once', async () => {
        texts.prepare('soil');
        texts.prepare('soil');

        await expect(texts.read('soil')).resolves.toBe('soil 1');
        await expect(texts.read('soil')).resolves.toBe('soil 2');
    });

    it('serves only what it was asked for', async () => {
        texts.prepare('soil');

        await expect(texts.read('water')).resolves.toBe('water 2');
    });

    it.each([
        ['it is too old', () => vi.advanceTimersByTime(5000)],
        ['something was written since', () => texts.forget()],
    ])('is thrown away when %s', async (_, happen) => {
        texts.prepare('soil');
        happen();

        await expect(texts.read('soil')).resolves.toBe('soil 2');
    });

    it('is asked for again when it failed', async () => {
        ask.mockRejectedValueOnce(new Error('offline'));
        texts.prepare('soil');

        await expect(texts.read('soil')).resolves.toBe('soil 1');
        expect(ask).toHaveBeenCalledTimes(2);
    });
});

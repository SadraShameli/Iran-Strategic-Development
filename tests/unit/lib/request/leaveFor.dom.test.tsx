import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { leaveFor } from '~/lib/request/leaveFor';

function askingToStay(): Event {
    const event = new Event('beforeunload', { cancelable: true });
    event.preventDefault();
    return event;
}

function pageShow(persisted: boolean): Event {
    return Object.assign(new Event('pageshow'), { persisted });
}

describe('leaving for another address', () => {
    const assign = vi.fn();
    const navigation = new EventTarget();

    beforeEach(() => {
        vi.stubGlobal('location', { assign });
        vi.stubGlobal('navigation', navigation);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        assign.mockReset();
    });

    async function isOverAfter(
        event: Event,
        target: EventTarget = globalThis,
    ): Promise<boolean> {
        const over = vi.fn();
        void leaveFor('/en').then(over);
        expect(assign).toHaveBeenCalledExactlyOnceWith('/en');
        target.dispatchEvent(event);
        await Promise.resolve();
        await Promise.resolve();
        return over.mock.calls.length > 0;
    }

    it.each([
        ['while the page is still loading', () => pageShow(false)],
        [
            'when nothing holds the page back',
            () => new Event('beforeunload', { cancelable: true }),
        ],
    ])('goes on %s', async (_, event) => {
        await expect(isOverAfter(event())).resolves.toBe(false);
    });

    it.each([
        ['the browser asks and the person may stay', askingToStay],
        ['Back shows the page again', () => pageShow(true)],
    ])('is over when %s', async (_, event) => {
        await expect(isOverAfter(event())).resolves.toBe(true);
    });

    it('is over when the browser is told to stop', async () => {
        await expect(
            isOverAfter(new Event('navigateerror'), navigation),
        ).resolves.toBe(true);
    });
});

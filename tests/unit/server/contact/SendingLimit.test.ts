import { describe, expect, it } from 'vitest';

import { SendingLimit } from '~/server/contact/SendingLimit';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function limitOf(perAddress: number, inTotal: number): SendingLimit {
    return new SendingLimit({
        inTotal,
        perAddress,
        totalWindowMs: DAY,
        windowMs: HOUR,
        withoutAddress: 3,
    });
}

describe('SendingLimit', () => {
    it('allows so many messages from one address, and others still', () => {
        const limit = limitOf(2, 10);

        expect(
            ['a', 'a', 'a', 'b'].map((address) => limit.allows(address, 0)),
        ).toEqual([true, true, false, true]);
    });

    it('allows so many messages in total, whoever sends them', () => {
        const limit = limitOf(2, 3);

        expect(
            ['a', 'b', 'c', 'd'].map((address) => limit.allows(address, 0)),
        ).toEqual([true, true, true, false]);
    });

    it('forgets a message exactly one window after it was sent', () => {
        const limit = limitOf(1, 10);
        limit.allows('a', 1000);

        expect(limit.allows('a', 1000 + HOUR - 1)).toBe(false);
        expect(limit.allows('a', 1000 + HOUR)).toBe(true);
    });

    it('counts the total over its own, longer window', () => {
        const limit = limitOf(1, 2);
        limit.allows('a', 0);
        limit.allows('a', HOUR);

        expect(limit.allows('a', 2 * HOUR)).toBe(false);
        expect(limit.allows('b', DAY - 1)).toBe(false);
        expect(limit.allows('b', DAY)).toBe(true);
        expect(limit.allows('c', DAY)).toBe(false);
    });

    it('does not count refused tries, so trying again never makes the wait longer', () => {
        const limit = limitOf(1, 10);
        limit.allows('a', 0);
        limit.allows('a', HOUR / 2);

        expect(limit.allows('a', HOUR)).toBe(true);
    });

    it('gives visitors without a known address one larger share together', () => {
        const limit = limitOf(1, 10);

        expect(
            [null, null, null, null, 'a'].map((address) =>
                limit.allows(address, 0),
            ),
        ).toEqual([true, true, true, false, true]);
    });

    it('gives back only the message that was not sent', () => {
        const limit = limitOf(2, 10);
        limit.allows('a', 1);
        limit.allows('a', 2);

        limit.giveBack('b', 1);
        limit.giveBack('a', 3);
        expect(limit.allows('a', 4)).toBe(false);

        limit.giveBack('a', 2);
        expect(limit.allows('a', 4)).toBe(true);
        expect(limit.allows('a', 5)).toBe(false);
    });
});

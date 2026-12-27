import { describe, expect, it } from 'vitest';

import { MailLimit, type Share } from '~/server/email/mail-limit';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function share(name: string, most: number, withinMs = HOUR): Share {
    return { most, name, withinMs };
}

function isTaken(limit: MailLimit, shares: readonly Share[], now = 0) {
    return limit.take(shares, now) !== null;
}

describe('MailLimit', () => {
    it('allows so many under one name, and others still', () => {
        const limit = new MailLimit();

        expect(
            ['a', 'a', 'a', 'b'].map((name) =>
                isTaken(limit, [share(name, 2)]),
            ),
        ).toEqual([true, true, false, true]);
    });

    it('allows only what every share has room for, and counts nothing else', () => {
        const limit = new MailLimit();
        const all = share('all', 3, DAY);
        isTaken(limit, [share('a', 1), all]);

        expect(isTaken(limit, [share('a', 1), all])).toBe(false);
        expect(isTaken(limit, [share('b', 1), all])).toBe(true);
        expect(isTaken(limit, [share('c', 1), all])).toBe(true);
        expect(isTaken(limit, [share('d', 1), all])).toBe(false);
    });

    it('forgets each share exactly one window later', () => {
        const limit = new MailLimit();
        const shares = [share('a', 1), share('all', 2, DAY)];
        isTaken(limit, shares, 1000);

        expect(isTaken(limit, shares, 1000 + HOUR - 1)).toBe(false);
        expect(isTaken(limit, shares, 1000 + HOUR)).toBe(true);
        expect(isTaken(limit, shares, 1000 + 2 * HOUR)).toBe(false);
        expect(isTaken(limit, shares, 1000 + DAY)).toBe(true);
    });

    it('gives back only what was taken together, once', () => {
        const limit = new MailLimit();
        const giveBack = limit.take([share('a', 2)], 0);
        limit.take([share('a', 2)], 0);

        giveBack?.();
        giveBack?.();

        expect(isTaken(limit, [share('a', 2)])).toBe(true);
        expect(isTaken(limit, [share('a', 2)])).toBe(false);
    });
});

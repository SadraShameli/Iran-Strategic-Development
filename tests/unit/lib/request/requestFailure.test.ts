import { describe, expect, it } from 'vitest';

import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import {
    arrived,
    FailureKind,
    failureOf,
    failureText,
    reach,
    RequestError,
} from '~/lib/request/requestFailure';

describe('a failed request', () => {
    it.each([
        [400, FailureKind.Refused],
        [401, FailureKind.SignedOut],
        [403, FailureKind.Refused],
        [404, FailureKind.Refused],
        [413, FailureKind.TooLong],
        [429, FailureKind.Broken],
        [500, FailureKind.Broken],
        [503, FailureKind.Broken],
        [200, FailureKind.Broken],
    ])('with status %i is %s', (status, kind) => {
        expect(failureOf(RequestError.answered(status, 'why'))).toEqual({
            detail: `HTTP ${String(status)}: why`,
            kind,
        });
    });

    it.each([
        new TypeError('Failed to fetch'),
        new DOMException('too slow', 'TimeoutError'),
    ])('without an answer means no connection: %s', async (fault) => {
        await expect(
            reach('/x', undefined, () => Promise.reject(fault)),
        ).rejects.toMatchObject({ kind: FailureKind.Offline });
    });

    it('whose answer broke off halfway means no connection', async () => {
        const body = Promise.reject(new TypeError('network error'));

        await expect(arrived(body)).rejects.toMatchObject({
            kind: FailureKind.Offline,
        });
    });

    it('that was cancelled stays a cancelled request', async () => {
        const cancelled = new DOMException('stop', 'AbortError');

        await expect(
            reach('/x', undefined, () => Promise.reject(cancelled)),
        ).rejects.toBe(cancelled);
    });

    it('for an unknown reason keeps the reason apart from the text', () => {
        const failure = failureOf(new Error('[{"code":"invalid_type"}]'));
        const t = textIn(Locale.English, 'common.failure');

        expect(failure.kind).toBe(FailureKind.Broken);
        expect(failureText(failure, t)).not.toContain('invalid_type');
        expect(failure.detail).toContain('invalid_type');
    });

    it.each(LOCALES)('has its own words for every kind in %s', (locale) => {
        const t = textIn(locale, 'common.failure');
        const texts = Object.values(FailureKind).map((kind) =>
            failureText({ kind }, t),
        );

        expect(new Set(texts).size).toBe(texts.length);
        for (const text of texts) expect(text).not.toMatch(/HTTP|[\d۰-۹]{3}/u);
    });
});

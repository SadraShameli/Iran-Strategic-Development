import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { safeAuthHandler } from '~/app/api/auth/safeAuthHandler';
import { failure } from '~/app/api/book/_editing/requests';
import { POST as sendContactMessage } from '~/app/api/contact/route';
import { unexpected } from '~/app/api/research/library';
import { BookBuilder } from '~/server/book/BookBuilder';
import { buildInBackground, requestBuild } from '~/server/book/bookBuilds';
import { ContentStore } from '~/server/book/ContentStore';
import { startMail } from '~/server/email/mail';
import type { keepSending as KeepSending } from '~/server/email/mail-sender';
import { readFrontPlan } from '~/server/front/readFrontPlan';

import { readSourceModules } from './sourceModules';

const REQUEST = new Request('https://book.example.test/api', {
    method: 'POST',
});
const SITE = 'https://book.example.test';

const { broken, forNobody, keepSending, reportCaught } = vi.hoisted(() => ({
    broken: new Error('the disk is full'),
    forNobody: vi.fn((work: () => unknown) => work()),
    keepSending: vi.fn<typeof KeepSending>(),
    reportCaught: vi.fn<(error: unknown, place: string) => void>(),
}));

vi.mock('~/lib/observability/server-sentry', () => ({
    forNobody,
    reportCaught,
}));
vi.mock('~/server/contact/addContactMessage', () => ({
    addContactMessage: () => Promise.reject(broken),
}));
vi.mock('~/server/email/lettermint', () => ({
    lettermintSettings: () => ({ from: 'site', token: 'invented', url: SITE }),
}));
vi.mock('~/server/email/mail-sender', () => ({ keepSending }));

function letter(): Request {
    return new Request(`${SITE}/api/contact`, {
        body: JSON.stringify({
            email: 'noor@example.test',
            message: 'invented',
            name: 'Noor',
        }),
        headers: {
            'content-type': 'application/json',
            host: new URL(SITE).host,
            origin: SITE,
            'sec-fetch-site': 'same-origin',
        },
        method: 'POST',
    });
}

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://a@errors.example.test/1');
    vi.stubGlobal('bookBuildQueue', undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    forNobody.mockClear();
    keepSending.mockReset().mockResolvedValue();
    reportCaught.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('an error that our own code answers', () => {
    it.each([
        ['a request for the book', () => failure(broken), 'book'],
        [
            'a request for the research',
            () => unexpected(broken, REQUEST),
            'research',
        ],
        [
            'the login',
            () =>
                safeAuthHandler(
                    () => Promise.reject(broken),
                    () => Promise.resolve(null),
                )(REQUEST.clone()),
            'login',
        ],
        ['a contact message', () => sendContactMessage(letter()), 'contact'],
    ])('still reaches Sentry: %s', async (_, answer, place) => {
        expect((await answer()).status).toBe(500);
        await vi.waitFor(() => {
            expect(reportCaught).toHaveBeenCalledExactlyOnceWith(broken, place);
        });
    });

    it('still reaches Sentry: a build nobody waits for', async () => {
        vi.spyOn(BookBuilder, 'open').mockRejectedValue(broken);
        buildInBackground();

        await vi.waitFor(() => {
            expect(reportCaught).toHaveBeenCalledExactlyOnceWith(
                broken,
                'book',
            );
        });
        await expect(requestBuild()).rejects.toBe(broken);
        expect(forNobody).toHaveBeenCalledTimes(3);
    });

    it('still reaches Sentry: the plan that all visitors share, as nobody', async () => {
        vi.spyOn(ContentStore.prototype, 'titles').mockRejectedValue(broken);
        await readFrontPlan();

        await vi.waitFor(() => {
            expect(reportCaught).toHaveBeenCalledExactlyOnceWith(
                broken,
                'front',
            );
        });
        expect(forNobody).toHaveBeenCalledOnce();
    });

    it('still reaches Sentry: mail that needs somebody, and no other news', async () => {
        startMail();
        const [sending, onProblem] = keepSending.mock.calls[0] ?? [];
        sending?.tell({ isSerious: false, line: 'Mail 1 was removed.' });
        sending?.tell({ isSerious: true, line: 'Mail 2 was refused.' });
        onProblem?.(broken);

        await vi.waitFor(() => {
            expect(reportCaught.mock.calls).toEqual([
                [new Error('Mail 2 was refused.'), 'mail'],
                [broken, 'mail'],
            ]);
        });
        expect(console.info).toHaveBeenCalledExactlyOnceWith(
            'Mail 1 was removed.',
        );
    });
});

it('no code of the server only writes an error in the log', async () => {
    const all = await readSourceModules();
    const silent = [...all]
        .filter(([file]) => /^(?:app\/api|server)\//u.test(file))
        .filter(([, { code }]) => /console\.(?:error|warn)\(/u.test(code))
        .map(([file]) => file);

    expect(silent).toEqual(['server/captureError.ts']);
});

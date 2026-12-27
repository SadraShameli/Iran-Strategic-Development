import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { safeAuthHandler } from '~/app/api/auth/safeAuthHandler';
import { failure } from '~/app/api/book/_editing/requests';
import { unexpected } from '~/app/api/research/library';
import { BookBuilder } from '~/server/book/BookBuilder';
import { buildInBackground, requestBuild } from '~/server/book/bookBuilds';
import { sendContactMessage } from '~/server/contact/sendContactMessage';

import { readSourceModules } from './sourceModules';

const REQUEST = new Request('https://book.example.test/api', {
    method: 'POST',
});
const LETTER = {
    email: 'noor@example.test',
    message: 'invented',
    name: 'Noor',
};

const reportCaught = vi.hoisted(() =>
    vi.fn<(error: unknown, place: string) => void>(),
);

vi.mock('~/lib/observability/server-sentry', () => ({ reportCaught }));

const broken = new Error('the disk is full');

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://a@errors.example.test/1');
    vi.stubGlobal('bookBuildQueue', undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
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
    });

    it.each([
        () => Promise.resolve(new Response(null, { status: 500 })),
        () => Promise.reject(new TypeError('Failed for noor@example.test')),
    ])(
        'still reaches Sentry: a letter that was not sent, without the letter',
        async (answer) => {
            vi.stubGlobal('fetch', answer);
            await sendContactMessage(LETTER, { from: 'site', key: 'key' });

            await vi.waitFor(() => {
                expect(reportCaught).toHaveBeenCalledOnce();
            });
            const [error] = reportCaught.mock.calls[0] ?? [];
            expect(String(error)).not.toMatch(/noor|invented/iu);
        },
    );
});

it('no code of the server only writes an error in the log', async () => {
    const all = await readSourceModules();
    const silent = [...all]
        .filter(([file]) => /^(?:app\/api|server)\//u.test(file))
        .filter(([, { code }]) => /console\.(?:error|warn)\(/u.test(code))
        .map(([file]) => file);

    expect(silent).toEqual(['server/captureError.ts']);
});

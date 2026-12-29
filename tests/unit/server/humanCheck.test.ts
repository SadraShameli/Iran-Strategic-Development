import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SITE = 'https://book.example.org';
const PASSED = {
    action: 'contact',
    hostname: 'book.example.org',
    success: true,
};

const ask = vi.fn<typeof fetch>();

function answer(body: object, status = 200): void {
    ask.mockResolvedValue(Response.json(body, { status }));
}

async function verdictOf(token = 'a-token'): Promise<string> {
    const { humanCheck } = await import('~/server/humanCheck');
    return humanCheck(token, 'contact');
}

beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('BETTER_AUTH_URL', SITE);
    vi.stubEnv('TURNSTILE_SITE_KEY', 'site-key');
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'secret-key');
    vi.stubGlobal('fetch', ask);
    vi.spyOn(console, 'error').mockReturnValue();
    ask.mockReset();
    answer(PASSED);
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('the security check', () => {
    it('asks Cloudflare about the token with the secret', async () => {
        await expect(verdictOf()).resolves.toBe('human');

        const [address, sent] = ask.mock.calls[0] ?? [];
        expect(address).toBe(
            'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        );
        expect(JSON.parse(sent?.body as string)).toEqual({
            response: 'a-token',
            secret: 'secret-key',
        });
    });

    it.each([
        ['is not accepted', { ...PASSED, success: false }],
        ['was made for another form', { ...PASSED, action: 'login' }],
        ['was made on another site', { ...PASSED, hostname: 'evil.example' }],
    ])('refuses a token that %s', async (_, body) => {
        answer(body);

        await expect(verdictOf()).resolves.toBe('refused');
    });

    it('refuses a token that Cloudflare calls wrong with an error status', async () => {
        answer(
            { 'error-codes': ['invalid-input-response'], success: false },
            400,
        );

        await expect(verdictOf()).resolves.toBe('refused');
    });

    it.each(['', 'x'.repeat(2049)])(
        'refuses a token of the wrong size without asking',
        async (token) => {
            await expect(verdictOf(token)).resolves.toBe('refused');
            expect(ask).not.toHaveBeenCalled();
        },
    );

    it.each([
        [
            'there is no connection',
            () => ask.mockRejectedValue(new Error('no')),
        ],
        ['the service is broken', () => answer({}, 503)],
        [
            'the service says so itself',
            () => answer({ 'error-codes': ['internal-error'], success: false }),
        ],
        [
            'the secret is wrong',
            () =>
                answer(
                    {
                        'error-codes': ['invalid-input-secret'],
                        success: false,
                    },
                    400,
                ),
        ],
    ])('cannot tell when %s', async (_, happens) => {
        happens();

        await expect(verdictOf()).resolves.toBe('unknown');
    });

    it('asks nobody while it has no keys', async () => {
        vi.stubEnv('TURNSTILE_SITE_KEY', '');
        vi.stubEnv('TURNSTILE_SECRET_KEY', '');

        await expect(verdictOf('')).resolves.toBe('human');
        expect(ask).not.toHaveBeenCalled();
    });
});

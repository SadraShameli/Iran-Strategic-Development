import { vi } from 'vitest';

interface KeptMail {
    readonly body: string;
    readonly id: string;
    readonly kind: string;
}

export const keepMail = vi.fn<(mail: KeptMail) => Promise<void>>();

export function mockMailDatabase(): void {
    keepMail.mockReset().mockResolvedValue();
    vi.doMock('~/server/db', () => ({
        db: {
            insert: () => ({
                values: (mail: KeptMail) => ({
                    onConflictDoNothing: () => ({
                        returning: async () => {
                            await keepMail(mail);
                            return [{ by: mail.id }];
                        },
                    }),
                }),
            }),
            select: () => ({
                from: () => ({ where: () => Promise.resolve([]) }),
            }),
        },
    }));
}

export function stubMailSettings(
    settings: Readonly<Record<string, string>> = {},
): void {
    const stubbed = {
        EMAIL_FROM: 'Site <site@example.org>',
        LETTERMINT_PROJECT_TOKEN: 'lm_key',
        LETTERMINT_URL: 'http://127.0.0.1:1',
        ...settings,
    };
    for (const [name, value] of Object.entries(stubbed)) {
        vi.stubEnv(name, value);
    }
}

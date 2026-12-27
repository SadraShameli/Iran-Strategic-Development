import { describe, expect, it, vi } from 'vitest';

import LoginPage from '~/app/[locale]/(front)/login/page';
import { Access } from '~/server/access/member';

vi.mock('next-intl/server', () => ({
    getLocale: () => Promise.resolve('en'),
    getTranslations: () =>
        Promise.resolve(
            Object.assign((key: string) => key, { rich: (key: string) => key }),
        ),
}));
vi.mock('~/server/access/requireMember', () => ({
    currentEntry: () => Promise.resolve({ access: Access.Refused }),
}));
vi.mock('~/server/front/requestedPlan', () => ({
    hasRequestedPlan: () => Promise.withResolvers<boolean>().promise,
}));

describe('the login page', () => {
    it('is shown while the plan of the book is still being read', async () => {
        await expect(
            LoginPage({
                params: Promise.resolve({ locale: 'en' }),
                searchParams: Promise.resolve({}),
            }),
        ).resolves.toBeDefined();
    });
});

import { describe, expect, it } from 'vitest';

import { lettermintSettings } from '~/server/email/lettermint';

const LIVE = 'https://api.lettermint.co/v1';
const LOCAL = 'http://127.0.0.1:3102';
const GIVEN = {
    EMAIL_FROM: 'Garden <garden@example.org>',
    LETTERMINT_PROJECT_TOKEN: ' lm_key\n',
    NODE_ENV: 'production',
};

describe('the settings for mail', () => {
    it('lead to Lettermint on the live site', () => {
        expect(lettermintSettings(GIVEN)).toEqual({
            from: 'Garden <garden@example.org>',
            token: 'lm_key',
            url: LIVE,
        });
    });

    it.each(['EMAIL_FROM', 'LETTERMINT_PROJECT_TOKEN'])(
        'are none without %s',
        (name) => {
            expect(
                lettermintSettings({ ...GIVEN, [name]: undefined }),
            ).toBeNull();
        },
    );

    it.each(['development', 'test'])(
        'never lead to a real mail in %s, even with a real key',
        (environment) => {
            const given = { ...GIVEN, NODE_ENV: environment };

            expect(lettermintSettings(given)).toBeNull();
            expect(
                lettermintSettings({ ...given, LETTERMINT_URL: LIVE }),
            ).toBeNull();
            expect(
                lettermintSettings({ ...given, LETTERMINT_URL: LOCAL }),
            ).toMatchObject({ url: LOCAL });
        },
    );
});

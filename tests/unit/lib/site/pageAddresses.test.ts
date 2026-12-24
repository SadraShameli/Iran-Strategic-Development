import { describe, expect, it } from 'vitest';

import { Locale } from '~/lib/i18n/Locale';
import { pageAddresses } from '~/lib/site/pageAddresses';

const SITE = 'https://book.example.org';

describe('pageAddresses', () => {
    it('gives each language its own address and Persian as the default', () => {
        const languages = {
            en: `${SITE}/en/contact`,
            fa: `${SITE}/contact`,
            nl: `${SITE}/nl/contact`,
            'x-default': `${SITE}/contact`,
        };

        expect(pageAddresses(SITE, '/contact', Locale.English)).toEqual({
            canonical: `${SITE}/en/contact`,
            languages,
        });
        expect(pageAddresses(SITE, '/contact', Locale.Persian)).toEqual({
            canonical: `${SITE}/contact`,
            languages,
        });
    });

    it('works for the front page', () => {
        expect(pageAddresses(SITE, '/', Locale.Persian).canonical).toBe(
            `${SITE}/`,
        );
    });
});

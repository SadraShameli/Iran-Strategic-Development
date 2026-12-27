import type { MetadataRoute } from 'next';

import { env } from '~/env';
import { LOCALES } from '~/lib/i18n/Locale';
import { CONTACT_PATH, PRIVACY_PATH } from '~/lib/site/contact';
import { pageAddresses } from '~/lib/site/pageAddresses';

const FOUND_PAGES = ['/', CONTACT_PATH, PRIVACY_PATH];

export default function sitemap(): MetadataRoute.Sitemap {
    return FOUND_PAGES.flatMap((path) =>
        LOCALES.map((locale) => {
            const { canonical, languages } = pageAddresses(
                env.BETTER_AUTH_URL,
                path,
                locale,
            );
            return { alternates: { languages }, url: canonical };
        }),
    );
}

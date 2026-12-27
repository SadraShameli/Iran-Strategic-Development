import type { MetadataRoute } from 'next';

import { env } from '~/env';
import { PRIVATE_PATHS } from '~/lib/access/privateRoutes';
import { LOCALES } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            disallow: [
                '/api/',
                ...LOCALES.flatMap((locale) =>
                    PRIVATE_PATHS.map((path) => localizedPath(path, locale)),
                ),
            ],
            userAgent: '*',
        },
        sitemap: new URL('/sitemap.xml', env.BETTER_AUTH_URL).href,
    };
}

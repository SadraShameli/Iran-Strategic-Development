import { getLocale } from 'next-intl/server';
import { connection } from 'next/server';
import 'server-only';

import { env } from '~/env';
import { type PageAddresses, pageAddresses } from '~/lib/site/pageAddresses';

export async function pageAlternates(pathname: string): Promise<PageAddresses> {
    const [locale] = await Promise.all([getLocale(), connection()]);
    return pageAddresses(env.BETTER_AUTH_URL, pathname, locale);
}

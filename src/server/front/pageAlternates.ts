import { getLocale } from 'next-intl/server';
import 'server-only';

import { env } from '~/env';
import { type PageAddresses, pageAddresses } from '~/lib/site/pageAddresses';

export async function pageAlternates(pathname: string): Promise<PageAddresses> {
    return pageAddresses(env.BETTER_AUTH_URL, pathname, await getLocale());
}

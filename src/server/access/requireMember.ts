import 'server-only';
import { getLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { LOGIN_PATH } from '~/lib/access/privateRoutes';
import { localizedPath } from '~/lib/i18n/localePath';
import { Access, type AdmittedEntry, entryFor } from '~/server/access/member';

export const requireMember = cache(async (): Promise<AdmittedEntry> => {
    const [entry, locale] = await Promise.all([currentEntry(), getLocale()]);
    if (entry.access === Access.Refused) {
        redirect(localizedPath(LOGIN_PATH, locale));
    }
    return entry;
});

async function currentEntry() {
    return entryFor(await headers());
}

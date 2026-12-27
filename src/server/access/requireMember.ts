import 'server-only';
import { getLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import {
    LOGIN_PATH,
    loginRedirect,
    REQUESTED_ADDRESS_HEADER,
} from '~/lib/access/privateRoutes';
import { localizedPath } from '~/lib/i18n/localePath';
import { Access, type AdmittedEntry, entryFor } from '~/server/access/member';

export const currentEntry = cache(async () => entryFor(await headers()));

export const requireMember = cache(async (): Promise<AdmittedEntry> => {
    const [entry, login] = await Promise.all([currentEntry(), loginAddress()]);
    if (entry.access === Access.Refused) redirect(login);
    return entry;
});

export async function isMember(): Promise<boolean> {
    const { access } = await currentEntry();
    return access !== Access.Refused;
}

async function loginAddress(): Promise<string> {
    const [requested, locale] = await Promise.all([headers(), getLocale()]);
    const address = requested.get(REQUESTED_ADDRESS_HEADER);
    return address === null
        ? localizedPath(LOGIN_PATH, locale)
        : loginRedirect(address);
}

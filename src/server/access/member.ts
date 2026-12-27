import 'server-only';

import { LOCAL_AUTHOR } from '~/lib/access/localAuthor';
import { MEMBER_HEADER } from '~/lib/book/snapshot';
import { nameMember } from '~/server/captureError';
import { describeError } from '~/server/describeError';

export enum Access {
    Local = 'local',
    Member = 'member',
    Refused = 'refused',
}

export type AdmittedEntry =
    | { readonly access: Access.Local }
    | { readonly access: Access.Member; readonly member: Member };

export type Entry = AdmittedEntry | { readonly access: Access.Refused };

interface Member {
    readonly email: string;
    readonly id: string;
    readonly name: string;
}

export function authorOf(entry: AdmittedEntry): string {
    if (entry.access === Access.Local) return LOCAL_AUTHOR;
    const { email, name } = entry.member;
    return name.trim() || email;
}

export async function entryFor(headers: Headers): Promise<Entry> {
    if (isDevelopment()) return { access: Access.Local };
    const member = await memberOf(headers);
    if (member === null) return { access: Access.Refused };
    await nameMember(member.id);
    return { access: Access.Member, member };
}

export function isPageOf(memberId: string, headers: Headers): boolean {
    return headers.get(MEMBER_HEADER) === memberId;
}

export async function memberOf(headers: Headers): Promise<Member | null> {
    const { failure, member } = await askMember(headers);
    if (failure !== undefined) {
        throw new Error(`The login could not be checked: ${failure}`);
    }
    return member;
}

function isDevelopment(): boolean {
    return process.env.NODE_ENV === 'development';
}

async function askMember(
    headers: Headers,
): Promise<{ readonly failure?: string; readonly member: Member | null }> {
    const { auth } = await import('~/server/better-auth');
    try {
        const session = await auth.api.getSession({ headers });
        if (session === null) return { member: null };
        const { email, id, name } = session.user;
        return { member: { email, id, name } };
    } catch (error) {
        return { failure: describeError(error), member: null };
    }
}

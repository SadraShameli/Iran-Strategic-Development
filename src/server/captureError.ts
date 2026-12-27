import 'server-only';

import { cleanLogLine } from '~/lib/observability/scrub';
import type * as serverSentry from '~/lib/observability/server-sentry';
import { describeError } from '~/server/describeError';

type Reports = typeof serverSentry;

export enum FaultPlace {
    Book = 'book',
    Contact = 'contact',
    Front = 'front',
    Highlight = 'highlight',
    Login = 'login',
    Mail = 'mail',
    Research = 'research',
}

export async function asNobody<Result>(
    work: () => Promise<Result> | Result,
): Promise<Result> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return work();
    const { forNobody } = await import('~/lib/observability/server-sentry');
    return forNobody(work);
}

export function captureError(
    error: unknown,
    place: FaultPlace,
    message: string,
): void {
    console.error(cleanLogLine(`${message}: ${describeError(error)}`));
    void withReports(({ reportCaught }) => {
        reportCaught(error, place);
    });
}

export function nameMember(id: string): Promise<void> {
    return withReports(({ nameVisitor }) => {
        nameVisitor(id);
    });
}

async function withReports(use: (reports: Reports) => void): Promise<void> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
    use(await import('~/lib/observability/server-sentry'));
}

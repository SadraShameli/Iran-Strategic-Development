import type { Instrumentation } from 'next';

const LONGEST_ANSWER_MS = 25_000;

export const onRequestError: Instrumentation.onRequestError = async (
    ...failure
) => {
    if (
        process.env.NEXT_RUNTIME !== 'nodejs' ||
        !process.env.NEXT_PUBLIC_SENTRY_DSN
    ) {
        return;
    }
    const { reportRequestError } =
        await import('~/lib/observability/server-sentry');
    await reportRequestError(...failure);
};

export async function register(): Promise<void> {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    await import('~/env').catch(() => process.exit(1));
    const { endWithoutWaiting } = await import('~/server/stopping');
    endWithoutWaiting(LONGEST_ANSWER_MS);
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
        const { startServerReports } =
            await import('~/lib/observability/server-sentry');
        const { fullClientAddress } =
            await import('~/server/contact/clientAddress');
        startServerReports(
            process.env.NEXT_PUBLIC_SENTRY_DSN,
            fullClientAddress,
        );
    }
    const { buildInBackground } = await import('~/server/book/bookBuilds');
    buildInBackground();
    const { startMail } = await import('~/server/email/mail');
    startMail();
}

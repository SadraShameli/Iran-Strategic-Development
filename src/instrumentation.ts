import type { Instrumentation } from 'next';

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
    const { endWithoutWaiting } = await import('~/server/stopping');
    endWithoutWaiting();
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
        const { startServerReports } =
            await import('~/lib/observability/server-sentry');
        startServerReports(process.env.NEXT_PUBLIC_SENTRY_DSN);
    }
    const { buildInBackground } = await import('~/server/book/bookBuilds');
    buildInBackground();
    const { startMail } = await import('~/server/email/mail');
    startMail();
}

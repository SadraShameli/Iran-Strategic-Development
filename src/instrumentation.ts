export async function register(): Promise<void> {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    const { buildInBackground } = await import('~/server/book/bookBuilds');
    buildInBackground();
    const { startMail } = await import('~/server/email/mail');
    startMail();
}

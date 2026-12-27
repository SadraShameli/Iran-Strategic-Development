export async function register(): Promise<void> {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    const { config } = await import('zod');
    config({ jitless: true });
    const { buildInBackground } = await import('~/server/book/bookBuilds');
    buildInBackground();
}

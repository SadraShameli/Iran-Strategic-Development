export async function withDatabase<T>(work: () => Promise<T>): Promise<T> {
    const { closeDatabase } = await import('~/server/db');
    try {
        return await work();
    } finally {
        await closeDatabase();
    }
}

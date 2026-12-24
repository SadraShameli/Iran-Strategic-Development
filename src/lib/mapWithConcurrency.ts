export async function mapWithConcurrency<T, R>(
    items: readonly T[],
    concurrency: number,
    task: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
    const results = Array.from<R>({ length: items.length });
    const queue = items.entries();
    let isFailed = false;
    const worker = async (): Promise<void> => {
        while (!isFailed) {
            const next = queue.next();
            if (next.done) return;
            const [index, item] = next.value;
            try {
                results[index] = await task(item, index);
            } catch (error) {
                isFailed = true;
                throw error;
            }
        }
    };
    const workers = Math.max(
        1,
        Math.min(Math.floor(concurrency) || 1, items.length),
    );
    await Promise.all(Array.from({ length: workers }, worker));
    return results;
}

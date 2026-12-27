import { withDatabase } from '~/cli/withDatabase';
import type { AccountBook } from '~/server/access/AccountBook';

export function withAccounts<T>(
    work: (accounts: AccountBook) => Promise<T>,
): Promise<T> {
    return withDatabase(async () => {
        const { AccountBook } = await import('~/server/access/AccountBook');
        return work(await AccountBook.open());
    });
}

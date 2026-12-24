import type { AccountBook } from '~/server/access/AccountBook';

import { withDatabase } from '~/cli/withDatabase';

export function withAccounts<T>(
    work: (accounts: AccountBook) => Promise<T>,
): Promise<T> {
    return withDatabase(async () => {
        const { AccountBook } = await import('~/server/access/AccountBook');
        return work(await AccountBook.open());
    });
}

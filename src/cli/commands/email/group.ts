import { emailGroup } from '~/cli/base/email-group';
import { DATABASE_PLACE } from '~/cli/databasePlace';

const group = emailGroup({
    ...DATABASE_PLACE,
    open: async () => {
        const { db } = await import('~/server/db');
        const { mailList } = await import('~/server/email/mail-list');
        return mailList(db);
    },
});

export default group;

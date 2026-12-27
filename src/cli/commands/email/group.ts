import { emailGroup } from '~/cli/base/email-group';

const group = emailGroup({
    close: async () => {
        const { closeDatabase } = await import('~/server/db');
        await closeDatabase();
    },
    open: async () => {
        const { db } = await import('~/server/db');
        const { mailList } = await import('~/server/email/mail-list');
        return mailList(db);
    },
});

export default group;

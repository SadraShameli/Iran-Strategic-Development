import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { sendDueMail } from '~/server/email/mail-sender';

import { RULES, SETTINGS } from './mail-setup';

const { DATABASE_URL = '', LATER_MS, MAIL_URL = '' } = process.env;
const later = Number(LATER_MS ?? 0);
const connection = postgres(DATABASE_URL, { max: 1 });

await sendDueMail({
    db: drizzle(connection),
    now: () => new Date(Date.now() + later),
    rules: RULES,
    settings: { ...SETTINGS, url: MAIL_URL },
    tell: ({ line }) => {
        console.log(line);
    },
});
await connection.end();

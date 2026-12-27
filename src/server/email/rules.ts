import type { MailRules } from './mail-rules';

const CONTACT_A_DAY = 90;
const CONTACT_A_MONTH = 100;

export const MAIL_RULES = {
    budget: { mostADay: CONTACT_A_DAY, mostAMonth: CONTACT_A_MONTH },
    kinds: {
        contact: { mostADay: CONTACT_A_DAY, mostToOneAnHour: CONTACT_A_DAY },
    },
    mostADay: CONTACT_A_DAY,
} as const satisfies MailRules;

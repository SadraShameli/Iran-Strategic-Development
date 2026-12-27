import type { MailRules } from './mail-rules';

const CONTACT_A_DAY = 20;

export const MAIL_RULES = {
    kinds: {
        contact: { mostADay: CONTACT_A_DAY, mostToOneAnHour: CONTACT_A_DAY },
    },
    mostADay: CONTACT_A_DAY,
} as const satisfies MailRules;

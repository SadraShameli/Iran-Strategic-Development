import { z } from 'zod/mini';

import { MESSAGE_LIMIT, NAME_LIMIT } from '~/lib/site/contactLimits';

const EMAIL_LIMIT = 254;
const ONE_LINE = /^\P{Cc}+$/u;

z.config({ jitless: true });

export const contactMessageSchema = z.object({
    email: z.pipe(
        z.string().check(z.trim()),
        z.email().check(z.maxLength(EMAIL_LIMIT)),
    ),
    message: z
        .string()
        .check(z.trim(), z.minLength(1), z.maxLength(MESSAGE_LIMIT)),
    name: z
        .string()
        .check(z.trim(), z.maxLength(NAME_LIMIT), z.regex(ONE_LINE)),
});

export type ContactMessage = z.infer<typeof contactMessageSchema>;

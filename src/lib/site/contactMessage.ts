import { z } from 'zod';

export const NAME_LIMIT = 100;
export const MESSAGE_LIMIT = 5000;

const EMAIL_LIMIT = 254;
const ONE_LINE = /^\P{Cc}+$/u;

export const contactMessageSchema = z.object({
    email: z.string().trim().pipe(z.email().max(EMAIL_LIMIT)),
    message: z.string().trim().min(1).max(MESSAGE_LIMIT),
    name: z.string().trim().max(NAME_LIMIT).regex(ONE_LINE),
});

export type ContactMessage = z.infer<typeof contactMessageSchema>;

import 'server-only';
import { env } from '~/env';
import { db } from '~/server/db';
import { describeError } from '~/server/describeError';

import { lettermintSettings } from './lettermint';
import { keepSending } from './mail-sender';
import { MAIL_RULES } from './rules';

export function mailSettings() {
    return lettermintSettings(env);
}

export function startMail(): void {
    const settings = mailSettings();
    if (settings === null) return;
    const sending = {
        db,
        rules: MAIL_RULES,
        settings,
        tell: ({ line }: { readonly line: string }) => {
            console.error(line);
        },
    };
    void keepSending(sending, (error) => {
        console.error(`The mail could not be sent: ${describeError(error)}`);
    });
}

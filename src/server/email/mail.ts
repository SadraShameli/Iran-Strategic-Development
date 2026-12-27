import 'server-only';
import { env } from '~/env';
import { captureError, FaultPlace } from '~/server/captureError';
import { db } from '~/server/db';

import { lettermintSettings } from './lettermint';
import { keepSending, type MailNews } from './mail-sender';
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
        tell: ({ isSerious, line }: MailNews) => {
            if (isSerious) {
                captureError(
                    new Error(line),
                    FaultPlace.Mail,
                    'The mail needs attention',
                );
            } else {
                console.info(line);
            }
        },
    };
    void keepSending(sending, (error) => {
        captureError(error, FaultPlace.Mail, 'The mail could not be sent');
    });
}

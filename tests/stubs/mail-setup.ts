import { createElement } from 'react';
import { type FakeAnswer, FakeLettermint } from '~tests/stubs/fake-lettermint';

import { MailQueue, type NewMail } from '~/server/email/mail-queue';
import type { MailRules } from '~/server/email/mail-rules';
import type { MailNews, MailSending } from '~/server/email/mail-sender';

export const RECEIVER = 'reader@example.org';
export const WORDS = 'Which plant suits a balcony?';
export const SETTINGS = { from: 'Garden <garden@example.org>', token: 'lm_a' };
export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
export const RULES = {
    kinds: {
        login: { mostADay: 50, mostToOneAnHour: 50, usefulForMs: HOUR_MS },
        question: { mostADay: 50, mostToOneAnHour: 50 },
    },
    mostADay: 100,
} as const satisfies MailRules;

export const MAIL_IS_LOST: FakeAnswer = {
    body: { errors: { 'to.0': ['no'] } },
    isTaken: false,
    status: 422,
};

export class MailDesk {
    static async open(db: MailSending['db']): Promise<MailDesk> {
        return new MailDesk(db, await FakeLettermint.start());
    }

    #laterMs = 0;
    readonly news: MailNews[] = [];
    readonly sending: MailSending;

    private constructor(
        db: MailSending['db'],
        readonly fake: FakeLettermint,
        rules: MailRules = RULES,
    ) {
        this.sending = {
            db,
            now: () => new Date(Date.now() + this.#laterMs),
            rules,
            settings: { ...SETTINGS, url: fake.url },
            tell: (news) => {
                this.news.push(news);
            },
        };
    }

    get serious(): string[] {
        return this.news
            .filter(({ isSerious }) => isSerious)
            .map(({ line }) => line);
    }

    get subjects(): string[] {
        return this.fake.delivered.map(({ subject }) => subject);
    }

    pass(ms: number): void {
        this.#laterMs += ms;
    }

    with(rules: MailRules): MailDesk {
        return new MailDesk(this.sending.db, this.fake, rules);
    }
}

export function newMail<Kind extends string>(
    kind: Kind,
    given: Partial<NewMail<Kind>> = {},
): NewMail<Kind> {
    return {
        content: createElement('p', {}, WORDS),
        from: SETTINGS.from,
        kind,
        subject: 'Balcony',
        to: RECEIVER,
        ...given,
    };
}

export function queueFor<Kind extends string>(
    rules: MailRules<Kind>,
): MailQueue<Kind> {
    return new MailQueue(rules);
}

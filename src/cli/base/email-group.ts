import { type CommandDef, defineCommand } from 'citty';

import { attempt } from './attempt';
import {
    type DatabasePlace,
    isLiveDatabase,
    isOnServer,
} from './live-database';
import { ui } from './ui';

interface ListedMail {
    readonly createdAt: Date;
    readonly id: string;
    readonly kind: string;
    readonly reason: null | string;
    readonly state: string;
    readonly tries: number;
}

interface ReadMail {
    readonly replyTo: readonly string[];
    readonly state: string;
    readonly subject: string;
    readonly text: string;
    readonly to: readonly string[];
}

interface Mails {
    readonly all: () => PromiseLike<readonly ListedMail[]>;
    readonly read: (id: string) => Promise<null | ReadMail>;
    readonly remove: (id: string) => Promise<boolean>;
    readonly sendAgain: (id: string) => Promise<boolean>;
}

export interface MailSource extends DatabasePlace {
    readonly close: () => Promise<void>;
    readonly open: () => Promise<Mails>;
}

const DOUBTFUL = 'doubtful';
const ID = {
    description: 'The number of the mail, as "email list" shows it',
    required: true,
    type: 'positional',
} as const;
const LIVE = {
    description: 'Work on the mail of the live site from another computer',
    type: 'boolean',
} as const;
const NUMBER = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
const YES = {
    description: 'Do it without asking',
    type: 'boolean',
} as const;

export function emailGroup({ close, open, ...place }: MailSource): CommandDef {
    const withMails = (work: (mails: Mails) => Promise<void>) =>
        attempt(async () => {
            try {
                await work(await open());
            } finally {
                await close();
            }
        });
    const changeMails = (
        live: boolean | undefined,
        work: (mails: Mails) => Promise<void>,
    ) =>
        withMails(async (mails) => {
            const isMeant = live === true || isOnServer();
            if (!isMeant && (await isLiveDatabase(place))) {
                throw new Error(
                    'This is the database of the live site. Add --live if you mean a mail there.',
                );
            }
            await work(mails);
        });
    const list = defineCommand({
        meta: {
            description: 'Show what waits and what could not be sent',
            name: 'list',
        },
        run: () =>
            withMails(async (mails) => {
                const all = await mails.all();
                if (all.length === 0) ui.muted('Every mail was sent');
                for (const mail of all) ui.line(lineOf(mail));
            }),
    });
    const show = defineCommand({
        args: { id: ID },
        meta: { description: 'Read one mail', name: 'show' },
        run: ({ args: { id } }) =>
            withMails(async (mails) => {
                const { replyTo, subject, text, to } = await find(mails, id);
                ui.line(`To: ${to.join(', ')}`);
                if (replyTo.length > 0) {
                    ui.line(`Answer to: ${replyTo.join(', ')}`);
                }
                ui.line(`Subject: ${subject}\n\n${text}`);
            }),
    });
    const retry = defineCommand({
        args: { id: ID, live: LIVE, yes: YES },
        meta: { description: 'Send a failed mail again', name: 'retry' },
        run: ({ args: { id, live, yes } }) =>
            changeMails(live, async (mails) => {
                const { state } = await find(mails, id);
                if (state === DOUBTFUL && yes !== true) {
                    throw new Error(
                        'This mail may have been sent already. Look at Lettermint first, and add --yes to send it again.',
                    );
                }
                tellWhether(await mails.sendAgain(id), 'It is sent again');
            }),
    });
    const remove = defineCommand({
        args: { id: ID, live: LIVE, yes: YES },
        meta: { description: 'Remove a failed mail', name: 'remove' },
        run: ({ args: { id, live, yes } }) =>
            changeMails(live, async (mails) => {
                assertNumber(id);
                if (yes !== true) {
                    throw new Error(
                        'Its text cannot be read afterwards. Add --yes to remove it.',
                    );
                }
                tellWhether(await mails.remove(id), 'It is removed');
            }),
    });
    return defineCommand({
        meta: { description: 'Mail that was not sent', name: 'email' },
        subCommands: { list, remove, retry, show },
    });
}

function assertNumber(id: string): void {
    if (!NUMBER.test(id)) throw new Error('This is no number of a mail.');
}

async function find(mails: Mails, id: string): Promise<ReadMail> {
    assertNumber(id);
    const mail = await mails.read(id);
    if (mail === null) throw new Error('There is no text of such a mail.');
    return mail;
}

function lineOf({
    createdAt,
    id,
    kind,
    reason,
    state,
    tries,
}: ListedMail): string {
    const at = createdAt.toISOString().slice(0, 16).replace('T', ' ');
    const why = reason === null ? '' : `: ${reason}`;
    return `${id}  ${at}  ${kind}  ${state} after ${String(tries)} tries${why}`;
}

function tellWhether(isDone: boolean, text: string): void {
    if (!isDone) {
        throw new Error(
            'Only a mail that failed can be sent again or removed.',
        );
    }
    ui.success(text);
}

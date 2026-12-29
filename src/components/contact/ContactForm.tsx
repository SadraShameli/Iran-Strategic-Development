'use client';

import { SendIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

import { EmailLink } from '~/components/contact/EmailLink';
import { MessageSent } from '~/components/contact/MessageSent';
import {
    sendMessage,
    type SendProblem,
} from '~/components/contact/sendMessage';
import { FormProblem } from '~/components/front/FormProblem';
import { HumanCheck } from '~/components/front/HumanCheck';
import { PUBLIC_INPUT, PublicField } from '~/components/front/PublicField';
import { focusField, formText } from '~/components/front/publicForm';
import { PublicLead } from '~/components/front/PublicHeading';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Spinner } from '~/components/ui/spinner';
import { Textarea } from '~/components/ui/textarea';
import { useWrittenDirection } from '~/hooks/useWrittenDirection';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';
import { PRIVACY_PATH } from '~/lib/site/contact';
import { MESSAGE_LIMIT, NAME_LIMIT } from '~/lib/site/contactLimits';
import type { ContactMessage } from '~/lib/site/contactMessage';
import { HUMAN_TOKEN_FIELD } from '~/lib/site/humanCheck';

type Excesses = ReadonlyMap<FieldName, number>;
type FieldName = 'email' | 'message' | 'name';

const FIELDS: readonly FieldName[] = ['name', 'email', 'message'];
const LIMITS: ReadonlyMap<FieldName, number> = new Map([
    ['message', MESSAGE_LIMIT],
    ['name', NAME_LIMIT],
]);
const NOTHING_WRONG: Excesses = new Map();
const WRITTEN = 'ltr:[unicode-bidi:plaintext]';

export function ContactForm({
    siteKey,
}: Readonly<{ siteKey?: Promise<null | string> }>) {
    const t = useTranslations('contact.form');
    const lead = useTranslations('contact')('lead');
    const format = useFormat();
    const websiteId = useId();
    const [wrong, setWrong] = useState(NOTHING_WRONG);
    const [problem, setProblem] = useState<null | SendProblem>(null);
    const [isBusy, setIsBusy] = useState(false);
    const [spentTokens, setSpentTokens] = useState(0);
    const [sentFrom, setSentFrom] = useState<null | string>(null);

    const messageId = useRef<null | string>(null);
    const nameField = useWrittenDirection();
    const messageField = useWrittenDirection();
    const [isWritingAgain, setIsWritingAgain] = useState(false);

    useEffect(() => {
        if (isWritingAgain) nameField.element?.focus();
    }, [isWritingAgain, nameField.element]);

    useLayoutEffect(
        () => () => {
            setIsWritingAgain(false);
            setProblem(null);
            setSentFrom(null);
        },
        [],
    );

    if (sentFrom !== null) {
        return (
            <MessageSent
                email={sentFrom}
                onAgain={() => {
                    setSentFrom(null);
                    setIsWritingAgain(true);
                }}
            />
        );
    }

    const submit = async (filled: HTMLFormElement) => {
        if (isBusy) return;
        const data = new FormData(filled);
        setProblem(null);
        setIsBusy(true);
        const schema = await loadSchema();
        const parsed = schema?.safeParse(Object.fromEntries(data));
        if (parsed?.success === false) {
            setIsBusy(false);
            const paths = new Set(
                parsed.error.issues.map(({ path }) => path[0]),
            );
            const found = FIELDS.filter((name) => paths.has(name));
            setWrong(
                new Map(
                    found.map((name) => [
                        name,
                        excessOf(name, formText(data, name)),
                    ]),
                ),
            );
            focusField(filled, found[0] ?? '');
            return;
        }
        setWrong(NOTHING_WRONG);
        const message = parsed?.data ?? writtenIn(data);
        messageId.current ??= crypto.randomUUID();
        const token = formText(data, HUMAN_TOKEN_FIELD);
        const found = await sendMessage(
            {
                ...message,
                id: messageId.current,
                website: formText(data, 'website'),
            },
            token,
        );
        setIsBusy(false);
        if (token !== '') setSpentTokens((spent) => spent + 1);
        setProblem(found);
        if (found !== null) return;
        messageId.current = null;
        setIsWritingAgain(false);
        setSentFrom(message.email);
    };

    const change = (name: FieldName, text: string) => {
        messageId.current = null;
        setProblem(null);
        const before = wrong.get(name);
        if (before === undefined) return;
        const others = [...wrong].filter(([other]) => other !== name);
        const excess = before > 0 ? excessOf(name, text) : 0;
        setWrong(new Map(excess > 0 ? [...others, [name, excess]] : others));
    };

    const lengths = (name: FieldName) => {
        const excess = wrong.get(name) ?? 0;
        return {
            count: excess,
            excess: format.count(excess),
            limit: format.count(LIMITS.get(name) ?? 0),
        };
    };
    const problemOf = (name: FieldName, missing: string, tooLong = missing) => {
        const excess = wrong.get(name);
        if (excess === undefined) return null;
        return excess === 0 ? missing : tooLong;
    };

    return (
        <>
            <PublicLead>{lead}</PublicLead>
            <form
                className="mt-9 grid gap-5"
                method="post"
                noValidate
                onFocus={() => {
                    void loadSchema();
                }}
                onSubmit={(event) => {
                    event.preventDefault();
                    void submit(event.currentTarget);
                }}
            >
                <div className="grid items-start gap-5 sm:grid-cols-2">
                    <PublicField
                        isInvalid={wrong.has('name')}
                        label={t('name')}
                        problem={problemOf(
                            'name',
                            t('nameProblem'),
                            t('nameTooLong', lengths('name')),
                        )}
                    >
                        {(field) => (
                            <Input
                                {...field}
                                {...nameField.props}
                                autoComplete="name"
                                className={`${PUBLIC_INPUT} ${WRITTEN}`}
                                data-kept
                                name="name"
                                onChange={(event) => {
                                    change('name', event.target.value);
                                }}
                                readOnly={isBusy}
                            />
                        )}
                    </PublicField>
                    <PublicField
                        isInvalid={wrong.has('email')}
                        label={t('email')}
                        problem={problemOf('email', t('emailProblem'))}
                    >
                        {(field) => (
                            <Input
                                {...field}
                                autoComplete="email"
                                className={PUBLIC_INPUT}
                                data-kept
                                dir="ltr"
                                name="email"
                                onChange={(event) => {
                                    change('email', event.target.value);
                                }}
                                readOnly={isBusy}
                                type="email"
                            />
                        )}
                    </PublicField>
                </div>
                <PublicField
                    isInvalid={wrong.has('message')}
                    label={t('message')}
                    problem={problemOf(
                        'message',
                        t('messageProblem'),
                        t('messageTooLong', lengths('message')),
                    )}
                >
                    {(field) => (
                        <Textarea
                            {...field}
                            {...messageField.props}
                            className={`max-h-96 min-h-44 scroll-mt-12 rounded-md p-3 leading-relaxed ${WRITTEN}`}
                            data-kept
                            name="message"
                            onChange={(event) => {
                                change('message', event.target.value);
                            }}
                            readOnly={isBusy}
                        />
                    )}
                </PublicField>
                <div aria-hidden className="sr-only">
                    <Label htmlFor={websiteId}>{t('website')}</Label>
                    <Input
                        autoComplete="off"
                        id={websiteId}
                        name="website"
                        tabIndex={-1}
                    />
                </div>
                <HumanCheck
                    form="contact"
                    key={spentTokens}
                    siteKey={siteKey}
                />
                <Button
                    aria-disabled={isBusy}
                    className="aria-disabled:opacity-60 sm:justify-self-start"
                    size="pill"
                    type="submit"
                >
                    {isBusy ? (
                        <Spinner />
                    ) : (
                        <SendIcon className="rtl:-scale-x-100" />
                    )}
                    {t(isBusy ? 'sending' : 'send')}
                </Button>
                <p className="text-sm text-muted-foreground">
                    {t.rich('privacy', {
                        privacy: (chunks) => (
                            <Link
                                className="underline underline-offset-4 hover:text-foreground"
                                href={PRIVACY_PATH}
                            >
                                {chunks}
                            </Link>
                        ),
                    })}
                </p>
                {problem === null ? null : (
                    <FormProblem>
                        <p>
                            {t.rich(problem, {
                                address: () => (
                                    <EmailLink className="font-medium text-foreground underline underline-offset-4" />
                                ),
                            })}
                        </p>
                    </FormProblem>
                )}
            </form>
        </>
    );
}

function excessOf(name: FieldName, text: string): number {
    return Math.max(0, text.trim().length - (LIMITS.get(name) ?? Infinity));
}

async function loadSchema() {
    try {
        const { contactMessageSchema } =
            await import('~/lib/site/contactMessage');
        return contactMessageSchema;
    } catch {
        return null;
    }
}

function writtenIn(data: FormData): ContactMessage {
    return {
        email: formText(data, 'email').trim(),
        message: formText(data, 'message').trim(),
        name: formText(data, 'name').trim(),
    };
}

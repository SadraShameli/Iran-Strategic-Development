'use client';

import { CircleAlertIcon, SendIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';

import { ContactField } from '~/components/contact/ContactField';
import { EmailLink } from '~/components/contact/EmailLink';
import { MessageSent } from '~/components/contact/MessageSent';
import {
    sendMessage,
    type SendProblem,
} from '~/components/contact/sendMessage';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Spinner } from '~/components/ui/spinner';
import { Textarea } from '~/components/ui/textarea';
import { useFormat } from '~/lib/i18n/useFormat';
import {
    contactMessageSchema,
    MESSAGE_LIMIT,
    NAME_LIMIT,
} from '~/lib/site/contactMessage';

type FieldName = 'email' | 'message' | 'name';

const FIELDS: readonly FieldName[] = ['name', 'email', 'message'];
const NONE: ReadonlySet<FieldName> = new Set();

export function ContactForm() {
    const t = useTranslations('contact.form');
    const format = useFormat();
    const websiteId = useId();
    const [invalid, setInvalid] = useState(NONE);
    const [problem, setProblem] = useState<null | SendProblem>(null);
    const [isBusy, setIsBusy] = useState(false);
    const [sentFrom, setSentFrom] = useState<null | string>(null);

    const nameField = useRef<HTMLInputElement>(null);
    const [isWritingAgain, setIsWritingAgain] = useState(false);

    useEffect(() => {
        if (isWritingAgain) nameField.current?.focus();
    }, [isWritingAgain]);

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
        const parsed = contactMessageSchema.safeParse(Object.fromEntries(data));
        setProblem(null);
        if (!parsed.success) {
            const paths = new Set(
                parsed.error.issues.map(({ path }) => path[0]),
            );
            const wrong = FIELDS.filter((name) => paths.has(name));
            setInvalid(new Set(wrong));
            filled
                .querySelector<HTMLElement>(
                    `[name="${CSS.escape(wrong[0] ?? '')}"]`,
                )
                ?.focus();
            return;
        }
        setInvalid(NONE);
        setIsBusy(true);
        const website = data.get('website');
        const found = await sendMessage({
            ...parsed.data,
            website: typeof website === 'string' ? website : '',
        });
        setIsBusy(false);
        setProblem(found);
        if (found !== null) {
            return;
        }

        setIsWritingAgain(false);
        setSentFrom(parsed.data.email);
    };

    const clear = (name: FieldName) => () => {
        if (!invalid.has(name)) return;
        setInvalid(new Set([...invalid].filter((other) => other !== name)));
    };

    return (
        <form
            className="grid gap-5"
            method="post"
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                void submit(event.currentTarget);
            }}
        >
            <div className="grid items-start gap-5 sm:grid-cols-2">
                <ContactField
                    isInvalid={invalid.has('name')}
                    label={t('name')}
                    problem={t('nameProblem', {
                        limit: format.count(NAME_LIMIT),
                    })}
                >
                    {(field) => (
                        <Input
                            {...field}
                            autoComplete="name"
                            className="h-11 [unicode-bidi:plaintext]"
                            name="name"
                            onChange={clear('name')}
                            ref={nameField}
                        />
                    )}
                </ContactField>
                <ContactField
                    isInvalid={invalid.has('email')}
                    label={t('email')}
                    problem={t('emailProblem')}
                >
                    {(field) => (
                        <Input
                            {...field}
                            autoComplete="email"
                            className="h-11"
                            dir="ltr"
                            name="email"
                            onChange={clear('email')}
                            type="email"
                        />
                    )}
                </ContactField>
            </div>
            <ContactField
                isInvalid={invalid.has('message')}
                label={t('message')}
                problem={t('messageProblem', {
                    limit: format.count(MESSAGE_LIMIT),
                })}
            >
                {(field) => (
                    <Textarea
                        {...field}
                        className="max-h-96 min-h-44 py-3 leading-relaxed [unicode-bidi:plaintext]"
                        name="message"
                        onChange={clear('message')}
                    />
                )}
            </ContactField>
            <div aria-hidden className="sr-only">
                <Label htmlFor={websiteId}>{t('website')}</Label>
                <Input
                    autoComplete="off"
                    id={websiteId}
                    name="website"
                    tabIndex={-1}
                />
            </div>
            {problem === null ? null : (
                <Alert variant="destructive">
                    <CircleAlertIcon className="size-4" />
                    <AlertDescription>
                        <p>
                            {t.rich(problem, {
                                address: () => (
                                    <EmailLink className="font-medium text-foreground underline underline-offset-4" />
                                ),
                            })}
                        </p>
                    </AlertDescription>
                </Alert>
            )}
            <Button
                aria-disabled={isBusy}
                className="h-11 rounded-full px-7 aria-disabled:opacity-60 sm:justify-self-start"
                size="lg"
                type="submit"
            >
                {isBusy ? (
                    <Spinner />
                ) : (
                    <SendIcon className="rtl:-scale-x-100" />
                )}
                {t(isBusy ? 'sending' : 'send')}
            </Button>
        </form>
    );
}

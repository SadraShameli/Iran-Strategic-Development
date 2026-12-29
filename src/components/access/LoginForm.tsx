'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import { PasswordInput } from '~/components/access/PasswordInput';
import { FormProblem } from '~/components/front/FormProblem';
import { HumanCheck } from '~/components/front/HumanCheck';
import { PUBLIC_INPUT, PublicField } from '~/components/front/PublicField';
import { focusField, formText } from '~/components/front/publicForm';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Spinner } from '~/components/ui/spinner';
import { signIn } from '~/lib/access/loginRequests';
import { Link } from '~/lib/i18n/navigation';
import { CONTACT_PATH } from '~/lib/site/contact';
import { HUMAN_TOKEN_FIELD } from '~/lib/site/humanCheck';

type FieldName = 'email' | 'password';
type Problem = 'failed' | 'tooMany' | 'unchecked' | 'wrong';

const FIELDS: readonly FieldName[] = ['email', 'password'];
const NONE: ReadonlySet<FieldName> = new Set();
const PROBLEMS: ReadonlyMap<number, Problem> = new Map([
    [400, 'wrong'],
    [401, 'wrong'],
    [403, 'unchecked'],
    [429, 'tooMany'],
]);
const TEXT_LINK =
    'font-medium whitespace-nowrap text-foreground underline underline-offset-4 pointer-coarse:inline-block pointer-coarse:py-2.5';

export function LoginForm({
    nextPath,
    siteKey,
}: Readonly<{ nextPath: string; siteKey?: Promise<null | string> }>) {
    const t = useTranslations('access');
    const [missing, setMissing] = useState(NONE);
    const [problem, setProblem] = useState<null | Problem>(null);
    const [isBusy, setIsBusy] = useState(false);
    const [isShown, setIsShown] = useState(false);
    const [spentTokens, setSpentTokens] = useState(0);
    const passwordField = useRef<HTMLInputElement>(null);

    useLayoutEffect(() => {
        const password = passwordField.current;
        return () => {
            if (password) password.value = '';
            setIsShown(false);
            setMissing(NONE);
            setProblem(null);
        };
    }, []);

    const submit = async (form: HTMLFormElement) => {
        if (isBusy) return;
        const data = new FormData(form);
        const email = formText(data, 'email').trim();
        const password = formText(data, 'password');
        const empty = FIELDS.filter(
            (name) => (name === 'email' ? email : password) === '',
        );
        setProblem(null);
        setMissing(new Set(empty));
        const [first] = empty;
        if (first !== undefined) {
            focusField(form, first);
            return;
        }
        setIsShown(false);
        setIsBusy(true);
        const token = formText(data, HUMAN_TOKEN_FIELD);
        const found = await signInProblem(email, password, token);
        if (found === null) {
            globalThis.location.assign(nextPath);
            return;
        }
        setIsBusy(false);
        setProblem(found);
        if (token !== '') setSpentTokens((spent) => spent + 1);
    };

    const clear = (name: FieldName) => () => {
        setProblem(null);
        setMissing(new Set([...missing].filter((other) => other !== name)));
    };
    const isInvalid = (name: FieldName) =>
        missing.has(name) || problem === 'wrong';

    return (
        <form
            className="mt-9 grid max-w-100 gap-5"
            method="post"
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                void submit(event.currentTarget);
            }}
        >
            <PublicField
                isInvalid={isInvalid('email')}
                label={t('email')}
                problem={missing.has('email') ? t('emailMissing') : null}
            >
                {(field) => (
                    <Input
                        {...field}
                        autoComplete="username"
                        className={PUBLIC_INPUT}
                        data-kept
                        dir="ltr"
                        name="email"
                        onChange={clear('email')}
                        readOnly={isBusy}
                        type="email"
                    />
                )}
            </PublicField>
            <PublicField
                isInvalid={isInvalid('password')}
                label={t('password')}
                problem={missing.has('password') ? t('passwordMissing') : null}
            >
                {(field) => (
                    <PasswordInput
                        {...field}
                        autoComplete="current-password"
                        isShown={isShown}
                        name="password"
                        onChange={clear('password')}
                        onShownChange={setIsShown}
                        readOnly={isBusy}
                        ref={passwordField}
                    />
                )}
            </PublicField>
            <HumanCheck form="login" key={spentTokens} siteKey={siteKey} />
            <Button
                aria-disabled={isBusy}
                className="aria-disabled:opacity-60 sm:justify-self-start"
                size="pill"
                type="submit"
            >
                {isBusy ? <Spinner /> : null}
                {t(isBusy ? 'submitting' : 'submit')}
            </Button>
            {problem === null ? null : <FormProblem>{t(problem)}</FormProblem>}
            <p className="text-sm/relaxed text-muted-foreground">
                {t.rich('help', {
                    contact: (chunks: ReactNode) => (
                        <Link className={TEXT_LINK} href={CONTACT_PATH}>
                            {chunks}
                        </Link>
                    ),
                })}
            </p>
        </form>
    );
}

async function signInProblem(
    email: string,
    password: string,
    token: string,
): Promise<null | Problem> {
    try {
        const { ok, status } = await signIn(email, password, token);
        return ok ? null : (PROBLEMS.get(status) ?? 'failed');
    } catch {
        return 'failed';
    }
}

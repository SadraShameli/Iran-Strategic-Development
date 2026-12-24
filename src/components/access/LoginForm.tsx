'use client';

import { useTranslations } from 'next-intl';
import { type ComponentProps, useId, useState } from 'react';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Spinner } from '~/components/ui/spinner';
import { authClient } from '~/lib/access/authClient';
import { Link } from '~/lib/i18n/navigation';

type Problem = 'failed' | 'missing' | 'tooMany' | 'wrong';

const PROBLEMS: ReadonlyMap<number, Problem> = new Map([
    [400, 'wrong'],
    [401, 'wrong'],
    [429, 'tooMany'],
]);

export function LoginForm({ nextPath }: Readonly<{ nextPath: string }>) {
    const t = useTranslations('access');
    const [problem, setProblem] = useState<null | Problem>(null);
    const [isBusy, setIsBusy] = useState(false);
    const messageId = useId();

    const submit = async (form: HTMLFormElement) => {
        const data = new FormData(form);
        const email = textOf(data, 'email').trim();
        const password = textOf(data, 'password');
        if (email === '' || password === '') {
            setProblem('missing');
            return;
        }
        setProblem(null);
        setIsBusy(true);
        const found = await signInProblem(email, password);
        if (found === null) {
            globalThis.location.assign(nextPath);
            return;
        }
        setIsBusy(false);
        setProblem(found);
    };

    return (
        <form
            className="w-full max-w-95"
            method="post"
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                void submit(event.currentTarget);
            }}
        >
            <h1 className="text-3xl font-semibold">{t('title')}</h1>
            <p className="mt-2 leading-relaxed text-muted-foreground">
                {t('intro')}
            </p>
            <Field
                autoComplete="username"
                describedBy={messageId}
                isWrong={problem !== null}
                label={t('email')}
                name="email"
                type="email"
            />
            <Field
                autoComplete="current-password"
                describedBy={messageId}
                isWrong={problem !== null}
                label={t('password')}
                name="password"
                type="password"
            />
            <Button
                className="mt-7 w-full"
                disabled={isBusy}
                size="lg"
                type="submit"
            >
                {isBusy ? <Spinner /> : null}
                {t(isBusy ? 'submitting' : 'submit')}
            </Button>
            <p
                className="mt-3 min-h-7 text-sm text-destructive"
                id={messageId}
                role="alert"
            >
                {problem ? t(problem) : null}
            </p>
            <Button
                asChild
                className="h-9 px-0 text-muted-foreground"
                variant="link"
            >
                <Link href="/">{t('back')}</Link>
            </Button>
        </form>
    );
}

function Field({
    describedBy,
    isWrong,
    label,
    ...input
}: ComponentProps<typeof Input> & {
    readonly describedBy: string;
    readonly isWrong: boolean;
    readonly label: string;
}) {
    const id = useId();
    return (
        <div className="mt-5 grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
                aria-describedby={describedBy}
                aria-invalid={isWrong}
                className="h-11 rounded-md px-3 text-start shadow-xs"
                dir="ltr"
                id={id}
                {...input}
            />
        </div>
    );
}

async function signInProblem(
    email: string,
    password: string,
): Promise<null | Problem> {
    try {
        const { error } = await authClient.signIn.email({ email, password });
        return error ? (PROBLEMS.get(error.status) ?? 'failed') : null;
    } catch {
        return 'failed';
    }
}

function textOf(data: FormData, name: string): string {
    const value = data.get(name);
    return typeof value === 'string' ? value : '';
}

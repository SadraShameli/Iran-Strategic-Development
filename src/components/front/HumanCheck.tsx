'use client';

import { useLocale } from 'next-intl';
import { useTheme } from 'next-themes';
import Script from 'next/script';
import { Suspense, use, useEffect, useRef, useState } from 'react';

import type { CheckedForm } from '~/lib/site/humanCheck';

interface Turnstile {
    readonly remove: (widget: string) => void;
    readonly render: (box: HTMLElement, options: object) => string;
}

interface Check {
    readonly form: CheckedForm;
    readonly siteKey: Promise<null | string> | undefined;
}

const SCRIPT =
    'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const NARROWEST_FLEXIBLE_PX = 300;

export function HumanCheck({ form, siteKey }: Readonly<Check>) {
    return siteKey === undefined ? null : (
        <Suspense>
            <Requested form={form} siteKey={siteKey} />
        </Suspense>
    );
}

function Requested({
    form,
    siteKey,
}: Readonly<{ form: CheckedForm; siteKey: Promise<null | string> }>) {
    const key = use(siteKey);
    return key === null ? null : <Widget form={form} siteKey={key} />;
}

function Widget({
    form,
    siteKey,
}: Readonly<{ form: CheckedForm; siteKey: string }>) {
    const locale = useLocale();
    const { resolvedTheme } = useTheme();
    const box = useRef<HTMLDivElement>(null);
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        const { turnstile } = globalThis as { turnstile?: Turnstile };
        const element = box.current;
        if (!isLoaded || !turnstile || !element) return;
        const widget = turnstile.render(element, {
            action: form,
            language: locale,
            sitekey: siteKey,
            size:
                element.clientWidth < NARROWEST_FLEXIBLE_PX
                    ? 'compact'
                    : 'flexible',
            theme: resolvedTheme === 'dark' ? 'dark' : 'light',
        });
        return () => {
            turnstile.remove(widget);
        };
    }, [form, isLoaded, locale, resolvedTheme, siteKey]);

    return (
        <>
            <Script
                onReady={() => {
                    setIsLoaded(true);
                }}
                src={SCRIPT}
            />
            <div className="min-h-16.25" ref={box} />
        </>
    );
}

'use client';

import { useTranslations } from 'next-intl';
import { type ComponentProps, useEffect, useState } from 'react';

const SAID_AFTER_MS = 700;

export function LongWait({
    isWaiting,
    said,
}: Readonly<{ isWaiting: boolean; said?: string | undefined }>) {
    const t = useTranslations('common');
    const [isLong, setIsLong] = useState(false);
    useEffect(() => {
        if (!isWaiting) return;
        const timer = setTimeout(() => {
            setIsLong(true);
        }, SAID_AFTER_MS);
        return () => {
            clearTimeout(timer);
            setIsLong(false);
        };
    }, [isWaiting]);
    return (
        <span className="sr-only" role="status">
            {isLong ? (said ?? t('opening')) : null}
        </span>
    );
}

export function OpeningShape({
    said,
    ...props
}: ComponentProps<'div'> & { readonly said?: string }) {
    return (
        <>
            <LongWait isWaiting said={said} />
            <div aria-busy {...props} />
        </>
    );
}

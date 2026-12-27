'use client';

import { useTranslations } from 'next-intl';
import { type ComponentProps, useEffect, useState } from 'react';

const SAID_AFTER_MS = 700;

export function LongWait({ isWaiting }: Readonly<{ isWaiting: boolean }>) {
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
            {isLong ? t('opening') : null}
        </span>
    );
}

export function OpeningShape(props: ComponentProps<'div'>) {
    return (
        <>
            <LongWait isWaiting />
            <div aria-busy {...props} />
        </>
    );
}

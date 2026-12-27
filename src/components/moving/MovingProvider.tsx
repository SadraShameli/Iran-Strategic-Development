'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useState, useTransition } from 'react';

import { MoveContext } from '~/lib/i18n/moving';

const SAID_AFTER_MS = 700;

export function MovingProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [isMoving, startMoving] = useTransition();
    return (
        <MoveContext value={startMoving}>
            {isMoving ? <LeavingMark /> : null}
            <MovingSaid isMoving={isMoving} />
            {children}
        </MoveContext>
    );
}

function LeavingMark(): null {
    useEffect(() => {
        const { dataset } = document.documentElement;
        dataset.leaving = '';
        return () => {
            delete dataset.leaving;
        };
    }, []);
    return null;
}

function MovingSaid({ isMoving }: Readonly<{ isMoving: boolean }>) {
    const t = useTranslations('common');
    const [isLong, setIsLong] = useState(false);
    useEffect(() => {
        if (!isMoving) return;
        const timer = setTimeout(() => {
            setIsLong(true);
        }, SAID_AFTER_MS);
        return () => {
            clearTimeout(timer);
            setIsLong(false);
        };
    }, [isMoving]);
    return (
        <span className="sr-only" role="status">
            {isLong ? t('opening') : null}
        </span>
    );
}

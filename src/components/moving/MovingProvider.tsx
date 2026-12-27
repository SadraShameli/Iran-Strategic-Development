'use client';

import { type ReactNode, useEffect, useTransition } from 'react';

import { LongWait } from '~/components/moving/LongWait';
import { MoveContext } from '~/lib/i18n/moving';

export function MovingProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [isMoving, startMoving] = useTransition();
    return (
        <MoveContext value={startMoving}>
            {isMoving ? <LeavingMark /> : null}
            <LongWait isWaiting={isMoving} />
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

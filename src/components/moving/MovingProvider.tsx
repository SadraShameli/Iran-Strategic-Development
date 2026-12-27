'use client';

import { type ReactNode, useCallback, useEffect, useTransition } from 'react';

import { LongWait } from '~/components/moving/LongWait';
import { WaitStatus } from '~/components/moving/WaitStatus';
import { type Move, MoveContext, tellMove } from '~/lib/i18n/moving';

export function MovingProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [isMoving, startMoving] = useTransition();
    const move = useCallback<Move>(
        (go) => {
            tellMove();
            startMoving(go);
        },
        [startMoving],
    );
    return (
        <MoveContext value={move}>
            {isMoving ? <LeavingMark /> : null}
            <LongWait isWaiting={isMoving} />
            <WaitStatus />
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

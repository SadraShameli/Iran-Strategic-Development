'use client';

import { createContext, use } from 'react';

export type Move = (go: () => Promise<void> | void) => void;

const MOVE_BEGINS = 'movebegins';
const MOVES = [MOVE_BEGINS, 'popstate'];

export const MoveContext = createContext<Move>((go) => {
    void go();
});

export function onMove(listener: () => void): () => void {
    for (const move of MOVES) globalThis.addEventListener(move, listener);
    return () => {
        for (const move of MOVES) {
            globalThis.removeEventListener(move, listener);
        }
    };
}

export function tellMove(): void {
    globalThis.dispatchEvent(new Event(MOVE_BEGINS));
}

export function useMove(): Move {
    return use(MoveContext);
}

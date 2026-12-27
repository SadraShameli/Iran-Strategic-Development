'use client';

import { createContext, use } from 'react';

type Move = (go: () => Promise<void> | void) => void;

export const MoveContext = createContext<Move>((go) => {
    void go();
});

export function useMove(): Move {
    return use(MoveContext);
}

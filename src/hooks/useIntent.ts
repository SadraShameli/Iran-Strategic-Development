import {
    type FocusEvent,
    type KeyboardEvent,
    type PointerEvent,
    useEffect,
    useRef,
} from 'react';

import { mayLoadAhead } from '~/lib/request/mayLoadAhead';

const REST_MS = 80;
const CHOSEN = '[role="option"][aria-selected="true"]';

interface Rest {
    readonly goal: string;
    readonly timer: ReturnType<typeof setTimeout>;
}

export function useIntent(
    goalAt: (element: Element) => null | string,
    begin: (goal: string) => void,
) {
    const rest = useRef<null | Rest>(null);
    const leave = (): void => {
        clearTimeout(rest.current?.timer);
        rest.current = null;
    };
    const reach = (element: Element | null): void => {
        const goal = element && goalAt(element);
        if (goal !== null && mayLoadAhead()) begin(goal);
    };
    useEffect(
        () => () => {
            clearTimeout(rest.current?.timer);
        },
        [],
    );
    return {
        onFocus: ({ target }: FocusEvent) => {
            if (target.matches(':focus-visible')) reach(target);
        },
        onKeyUp: ({ currentTarget, key }: KeyboardEvent) => {
            if (key.startsWith('Arrow')) {
                reach(currentTarget.querySelector(CHOSEN));
            }
        },
        onPointerDown: ({ target }: PointerEvent) => {
            if (target instanceof Element) reach(target);
        },
        onPointerLeave: leave,
        onPointerOver: ({ target }: PointerEvent) => {
            if (!(target instanceof Element)) return;
            const goal = goalAt(target);
            if (goal !== null && goal === rest.current?.goal) return;
            leave();
            if (goal === null) return;
            rest.current = { goal, timer: setTimeout(reach, REST_MS, target) };
        },
    };
}

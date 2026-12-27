'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { relativeTimeSpan, type Span } from '~/lib/i18n/LocaleFormat';

interface Clock {
    readonly read: () => number;
    readonly subscribe: (listener: () => void) => () => void;
}

const SEPARATOR = ' ';

export function useNow(times: readonly string[]): number {
    const shown = times.join(SEPARATOR);
    const clock = useMemo(
        () => clockOf(shown === '' ? [] : shown.split(SEPARATOR)),
        [shown],
    );
    return useSyncExternalStore(clock.subscribe, clock.read, beforeReading);
}

function beforeReading(): number {
    return 0;
}

function clockOf(times: readonly string[]): Clock {
    return {
        read: () => unchangedSpan(times, Date.now()).start,
        subscribe: (listener) => {
            let timer: ReturnType<typeof setTimeout> | undefined;
            const follow = () => {
                clearTimeout(timer);
                if (document.visibilityState === 'hidden') return;
                listener();
                const now = Date.now();
                timer = setTimeout(follow, unchangedSpan(times, now).end - now);
            };
            document.addEventListener('visibilitychange', follow);
            globalThis.addEventListener('focus', follow);
            follow();
            return () => {
                clearTimeout(timer);
                document.removeEventListener('visibilitychange', follow);
                globalThis.removeEventListener('focus', follow);
            };
        },
    };
}

function unchangedSpan(times: readonly string[], now: number): Span {
    const spans = times.map((time) => relativeTimeSpan(time, now));
    return {
        end: Math.min(
            new Date(now).setHours(24, 0, 0, 0),
            ...spans.map(({ end }) => end),
        ),
        start: Math.max(
            new Date(now).setHours(0, 0, 0, 0),
            ...spans.map(({ start }) => start),
        ),
    };
}

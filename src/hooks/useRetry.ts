import { useEffect, useEffectEvent, useState, useTransition } from 'react';

interface Retry {
    readonly isRetrying: boolean;
    readonly isWaiting: boolean;
    readonly tryAgain: () => void;
}

export function useRetry(retry: () => void): Retry {
    const [isWaiting, setIsWaiting] = useState(false);
    const [isRetrying, startRetry] = useTransition();
    const tryAgain = (): void => {
        setIsWaiting(!navigator.onLine);
        if (navigator.onLine) startRetry(retry);
    };
    const onOnline = useEffectEvent(tryAgain);

    useEffect(() => {
        if (!isWaiting) return;
        const waiting = new AbortController();
        window.addEventListener(
            'online',
            () => {
                onOnline();
            },
            { signal: waiting.signal },
        );
        return () => {
            waiting.abort();
        };
    }, [isWaiting]);

    return { isRetrying, isWaiting, tryAgain };
}

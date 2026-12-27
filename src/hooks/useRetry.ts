import { useEffect, useEffectEvent, useState } from 'react';

interface Retry {
    readonly isWaiting: boolean;
    readonly tryAgain: () => void;
}

export function useRetry(retry: () => void): Retry {
    const [isWaiting, setIsWaiting] = useState(false);
    const tryAgain = (): void => {
        setIsWaiting(!navigator.onLine);
        if (navigator.onLine) retry();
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

    return { isWaiting, tryAgain };
}

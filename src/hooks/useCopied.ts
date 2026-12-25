import { useEffect, useState } from 'react';

const CONFIRMED_MS = 3000;

interface Copied {
    readonly copy: (text: string, onFailure: () => void) => Promise<void>;
    readonly isCopied: boolean;
}

export function useCopied(): Copied {
    const [copies, setCopies] = useState(0);

    useEffect(() => {
        if (copies === 0) return;
        const timer = setTimeout(() => {
            setCopies(0);
        }, CONFIRMED_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [copies]);

    const copy: Copied['copy'] = async (text, onFailure) => {
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            onFailure();
            return;
        }
        setCopies((count) => count + 1);
    };
    return { copy, isCopied: copies > 0 };
}

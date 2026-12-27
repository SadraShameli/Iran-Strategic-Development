import { useEffect } from 'react';

export interface PageError extends Error {
    readonly digest?: string;
}

export function useErrorNumber(error: PageError): null | string {
    const { digest = null } = error;
    useEffect(() => {
        if (digest === null) reportError(error);
    }, [digest, error]);
    return digest;
}

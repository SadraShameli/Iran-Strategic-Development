import { useRef } from 'react';

export interface AfterClose {
    readonly onCloseAutoFocus: (event: Event) => void;
    readonly run: (action: () => void) => void;
}

export function useAfterClose(): AfterClose {
    const pending = useRef<(() => void) | null>(null);
    return {
        onCloseAutoFocus: (event) => {
            const action = pending.current;
            if (action === null) return;
            pending.current = null;
            event.preventDefault();
            action();
        },
        run: (action) => {
            pending.current = action;
        },
    };
}

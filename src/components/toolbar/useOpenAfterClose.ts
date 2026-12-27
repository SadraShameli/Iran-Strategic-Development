import type { RefObject } from 'react';

import type { AfterClose } from '~/components/toolbar/useAfterClose';

export function useOpenAfterClose(
    triggerRef: RefObject<HTMLElement | null>,
    run: AfterClose['run'],
): (open: () => void) => void {
    return (open) => {
        run(() => {
            triggerRef.current?.focus();
            open();
        });
    };
}

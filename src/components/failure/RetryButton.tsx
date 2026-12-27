import type { ComponentProps } from 'react';

import { LongWait } from '~/components/moving/LongWait';
import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';

export function RetryButton({
    children,
    isRetrying,
    ...props
}: ComponentProps<typeof Button> & { readonly isRetrying: boolean }) {
    return (
        <Button aria-busy={isRetrying} {...props}>
            <LongWait isWaiting={isRetrying} />
            {isRetrying ? <Spinner /> : null}
            {children}
        </Button>
    );
}

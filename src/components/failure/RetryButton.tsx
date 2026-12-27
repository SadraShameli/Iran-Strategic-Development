import { cn } from 'cn';
import type { ComponentProps } from 'react';

import { LongWait } from '~/components/moving/LongWait';
import { Button } from '~/components/ui/button';

export function RetryButton({
    children,
    className,
    isRetrying,
    ...props
}: ComponentProps<typeof Button> & { readonly isRetrying: boolean }) {
    return (
        <Button
            aria-busy={isRetrying}
            className={cn(
                'aria-busy:animate-pulse aria-busy:opacity-60',
                className,
            )}
            {...props}
        >
            <LongWait isWaiting={isRetrying} />
            {children}
        </Button>
    );
}

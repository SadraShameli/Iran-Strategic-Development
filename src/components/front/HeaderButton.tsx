import type { ComponentProps } from 'react';

import { cn } from 'cn';

import { Button } from '~/components/ui/button';
import { IconTooltip } from '~/components/ui/tooltip';

export const PLAIN =
    'bg-transparent! text-muted-foreground hover:text-foreground aria-expanded:text-foreground';

export function HeaderButton({
    className,
    label,
    ...button
}: ComponentProps<typeof Button> & { readonly label: string }) {
    return (
        <IconTooltip label={label}>
            <Button
                aria-label={label}
                {...button}
                className={cn(PLAIN, 'size-9', className)}
                size="icon"
                variant="ghost"
            />
        </IconTooltip>
    );
}

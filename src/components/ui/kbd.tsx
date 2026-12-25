'use client';

import { cn } from 'cn';

import { keyLabel } from '~/lib/i18n/keyPress';
import { useIsApplePlatform } from '~/hooks/useIsApplePlatform';

function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
    return (
        <kbd
            data-slot="kbd"
            className={cn(
                'pointer-events-none inline-flex h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-sm border bg-transparent px-1 font-sans text-xs font-medium text-muted-foreground select-none',
                "[&_svg:not([class*='size-'])]:size-3",
                'in-data-[slot=tooltip-content]:border-background/40 in-data-[slot=tooltip-content]:text-background',
                '[[data-slot=button][data-variant=default]_&]:border-primary-foreground/40 [[data-slot=button][data-variant=default]_&]:text-primary-foreground',
                className,
            )}
            {...props}
        />
    );
}

function KbdGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <kbd
            data-slot="kbd-group"
            dir="ltr"
            className={cn(
                'inline-flex shrink-0 items-center gap-1 pointer-coarse:hidden',
                className,
            )}
            {...props}
        />
    );
}

function ShortcutKeys({
    keys,
    ...props
}: Omit<React.ComponentProps<typeof KbdGroup>, 'children'> & {
    keys: readonly string[];
}) {
    const isApple = useIsApplePlatform();
    return (
        <KbdGroup {...props}>
            {keys.map((key) => (
                <Kbd key={key}>{keyLabel(key, isApple)}</Kbd>
            ))}
        </KbdGroup>
    );
}

export { Kbd, KbdGroup, ShortcutKeys };

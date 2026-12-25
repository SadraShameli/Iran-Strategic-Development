import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { Slot } from 'radix-ui';

const buttonVariants = cva(
    "group/button inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-focus active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:not-focus-visible:ring-3 aria-invalid:not-focus-visible:ring-destructive/20 dark:aria-invalid:not-focus-visible:ring-destructive/40 pointer-coarse:min-h-11 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    {
        variants: {
            variant: {
                default:
                    'bg-primary text-primary-foreground hover:bg-primary/80',
                destructive:
                    'bg-destructive/10 text-destructive hover:bg-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30',
                outline:
                    'border border-input bg-background hover:bg-accent hover:text-accent-foreground disabled:hover:bg-background aria-expanded:bg-accent aria-expanded:text-accent-foreground dark:hover:bg-accent dark:disabled:hover:bg-background',
                secondary:
                    'bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]',
                ghost: 'hover:bg-accent hover:text-accent-foreground disabled:hover:bg-transparent aria-expanded:bg-accent aria-expanded:text-accent-foreground dark:hover:bg-accent/50 dark:disabled:hover:bg-transparent',
                link: 'text-primary underline-offset-4 hover:underline',
            },
            size: {
                default: 'h-8 px-3 has-[>svg]:px-2.5',
                xs: "h-6 gap-1 rounded-sm px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
                sm: "h-7 gap-1 rounded-md px-2.5 text-[0.8rem] has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3.5",
                lg: 'h-10 gap-2 rounded-md px-6 has-[>svg]:px-4',
                pill: 'h-11 gap-2 rounded-full px-7',
                icon: 'size-8 pointer-coarse:min-w-11',
                'icon-xs':
                    "size-6 rounded-sm pointer-coarse:min-w-11 [&_svg:not([class*='size-'])]:size-3.5",
                'icon-sm': 'size-7 rounded-md pointer-coarse:min-w-11',
                'icon-lg': 'size-9 pointer-coarse:min-w-11',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
);

function Button({
    className,
    variant = 'default',
    size = 'default',
    asChild = false,
    ...props
}: React.ComponentProps<'button'> &
    VariantProps<typeof buttonVariants> & {
        asChild?: boolean;
    }) {
    const Comp = asChild ? Slot.Root : 'button';

    return (
        <Comp
            data-slot="button"
            data-variant={variant}
            data-size={size}
            className={cn(buttonVariants({ variant, size, className }))}
            {...props}
        />
    );
}

export { Button, buttonVariants };

import { cn } from 'cn';
import type { ReactNode } from 'react';

export function SectionHeading({
    children,
    className,
}: Readonly<{ children: ReactNode; className?: string }>) {
    return (
        <h2
            className={cn(
                'text-3xl/snug font-medium text-balance text-muted-foreground lg:text-5xl/snug',
                className,
            )}
        >
            {children}
        </h2>
    );
}

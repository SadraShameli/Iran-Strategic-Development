import type { ReactNode } from 'react';

interface Text {
    readonly children: ReactNode;
}

export function PublicHeading({ children }: Text) {
    return (
        <h1 className="text-3xl/snug font-medium text-balance text-muted-foreground lg:text-5xl/snug">
            {children}
        </h1>
    );
}

export function PublicLead({ children }: Text) {
    return (
        <p className="mt-4 max-w-140 text-lg/loose text-balance text-muted-foreground">
            {children}
        </p>
    );
}

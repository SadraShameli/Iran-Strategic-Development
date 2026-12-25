import type { ReactNode } from 'react';

export function FoundWord({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <mark className="rounded-[3px] bg-highlight box-decoration-clone text-highlight-foreground">
            {children}
        </mark>
    );
}

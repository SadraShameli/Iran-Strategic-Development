import type { ReactNode } from 'react';

export function ViewerStrip({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <div className="flex min-h-10 shrink-0 items-center justify-center gap-3 border-b bg-background toolbar-inset py-1 pointer-coarse:min-h-12 pointer-coarse:px-2">
            {children}
        </div>
    );
}

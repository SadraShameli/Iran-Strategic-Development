import type { ReactNode } from 'react';

export const MARKS = {
    mark: (chunks: ReactNode) => (
        <strong className="font-medium text-foreground">{chunks}</strong>
    ),
};

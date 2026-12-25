import type { ReactNode } from 'react';

export const MARKS = {
    mark: (chunks: ReactNode) => (
        <strong className="inline-block font-medium text-foreground">
            {chunks}
        </strong>
    ),
};

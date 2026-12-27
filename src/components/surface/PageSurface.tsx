'use client';

import { useLayoutEffect } from 'react';

export enum Surface {
    Front = 'front',
    Workspace = 'workspace',
}

export function PageSurface({ surface }: Readonly<{ surface: Surface }>) {
    useLayoutEffect(() => {
        const { dataset } = document.documentElement;
        dataset.surface = surface;
        return () => {
            delete dataset.surface;
        };
    }, [surface]);
    return (
        <script
            dangerouslySetInnerHTML={{
                __html: `document.documentElement.dataset.surface="${surface}"`,
            }}
            suppressHydrationWarning
            type={
                typeof document === 'undefined'
                    ? 'text/javascript'
                    : 'text/plain'
            }
        />
    );
}

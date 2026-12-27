'use client';

import { useLayoutEffect } from 'react';

import type { Surface } from '~/components/surface/Surface';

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

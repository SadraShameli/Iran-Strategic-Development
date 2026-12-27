'use client';

import { type ReactNode, Suspense, use } from 'react';

export type PlanPresence = boolean | Promise<boolean>;

export function WhenPlanned({
    children,
    hasPlan,
}: Readonly<{ children: ReactNode; hasPlan: PlanPresence }>) {
    if (typeof hasPlan === 'boolean') return hasPlan ? children : null;
    return (
        <Suspense fallback={children}>
            <Awaited hasPlan={hasPlan}>{children}</Awaited>
        </Suspense>
    );
}

function Awaited({
    children,
    hasPlan,
}: Readonly<{ children: ReactNode; hasPlan: Promise<boolean> }>) {
    return use(hasPlan) ? children : null;
}

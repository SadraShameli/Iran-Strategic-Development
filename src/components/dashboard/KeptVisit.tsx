'use client';

import { useRouter } from 'next/navigation';
import { Fragment, type ReactNode } from 'react';

export function KeptVisit({ children }: Readonly<{ children: ReactNode }>) {
    const { bfcacheId } = useRouter();
    return <Fragment key={bfcacheId}>{children}</Fragment>;
}

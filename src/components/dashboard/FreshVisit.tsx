'use client';

import { Fragment, type ReactNode, useEffect, useState } from 'react';

export function FreshVisit({ children }: Readonly<{ children: ReactNode }>) {
    const [visit, setVisit] = useState(0);
    useEffect(
        () => () => {
            setVisit((previous) => previous + 1);
        },
        [],
    );
    return <Fragment key={visit}>{children}</Fragment>;
}

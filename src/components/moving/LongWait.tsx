'use client';

import { type ComponentProps, useEffect } from 'react';

import { waits } from '~/components/moving/waits';

export function LongWait({
    isWaiting,
    said,
}: Readonly<{ isWaiting: boolean; said?: string | undefined }>): null {
    useEffect(
        () => (isWaiting ? waits.begin(said) : undefined),
        [isWaiting, said],
    );
    return null;
}

export function OpeningShape({
    said,
    ...props
}: ComponentProps<'div'> & { readonly said?: string }) {
    return (
        <>
            <LongWait isWaiting said={said} />
            <div aria-busy {...props} />
        </>
    );
}

'use client';

import type { ReactNode } from 'react';

import { Link } from '~/lib/i18n/navigation';

export interface TitleCellProps {
    readonly aside?: ReactNode;
    readonly details?: ReactNode;
    readonly href: string;
    readonly isCurrent?: boolean;
    readonly title: ReactNode;
}

export function RowDetails({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <div className="flex basis-full flex-wrap items-center gap-x-3 gap-y-0.5 text-xs/5 text-muted-foreground empty:hidden">
            {children}
        </div>
    );
}

export function TitleCell({
    aside,
    details,
    href,
    isCurrent = false,
    title,
}: TitleCellProps) {
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <Link
                aria-current={isCurrent ? 'page' : undefined}
                className="relative min-w-0 hover:underline pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-3"
                href={href}
            >
                {title}
            </Link>
            {aside}
            {details ? <RowDetails>{details}</RowDetails> : null}
        </div>
    );
}

'use client';

import type { ReactNode } from 'react';

import { Link } from '~/lib/i18n/navigation';

export interface TitleCellProps {
    readonly detail: ReactNode;
    readonly href: string;
    readonly title: ReactNode;
}

export const TITLE_COLUMN = 'w-full max-w-0';

export function TitleCell({ detail, href, title }: TitleCellProps) {
    return (
        <Link
            className="flex w-fit max-w-full flex-col items-start rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring @2xl/table:flex-row @2xl/table:items-baseline @2xl/table:gap-2"
            href={href}
        >
            <span className="flex max-w-full min-w-0">{title}</span>
            <span className="flex max-w-full shrink-0 text-xs text-subtle-foreground @2xl/table:max-w-64">
                {detail}
            </span>
        </Link>
    );
}

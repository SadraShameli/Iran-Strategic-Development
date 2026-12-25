'use client';

import type { ComponentProps, ReactNode } from 'react';

import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';
import { Link } from '~/lib/i18n/navigation';

const INSIDE_ROW = -40;

type ChartRowProps = Pick<
    ComponentProps<typeof Link>,
    'href' | 'onNavigate'
> & {
    readonly bar: ReactNode;
    readonly description: string;
    readonly number: null | string;
    readonly spoken: string;
    readonly title: ReactNode;
};

export function ChartRow({
    bar,
    description,
    href,
    number,
    onNavigate,
    spoken,
    title,
}: ChartRowProps) {
    return (
        <li>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Link
                        className="-mx-2 flex flex-col gap-1 rounded-md px-2 py-1.5 text-sm/5 hover:bg-accent"
                        href={href}
                        onNavigate={onNavigate}
                    >
                        <span className="flex gap-2">
                            <span className="min-w-4 shrink-0 text-subtle-foreground tabular-nums">
                                {number}
                            </span>
                            {title}
                        </span>
                        <span
                            aria-hidden
                            className="flex h-4 items-center gap-2 text-xs font-medium tabular-nums"
                        >
                            {bar}
                        </span>
                        <span className="sr-only">{spoken}</span>
                    </Link>
                </TooltipTrigger>
                <TooltipContent align="end" side="top" sideOffset={INSIDE_ROW}>
                    {description}
                </TooltipContent>
            </Tooltip>
        </li>
    );
}

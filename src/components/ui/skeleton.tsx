import { cn } from 'cn';
import * as React from 'react';

import { OpeningShape } from '~/components/moving/LongWait';

const ROW_WIDTHS = ['72%', '58%', '80%', '64%', '76%'];
const LINE_WIDTHS = [
    'w-full',
    'w-11/12',
    'w-full',
    'w-4/5',
    'w-2/5',
    'w-full',
    'w-full',
    'w-3/4',
];

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="skeleton"
            className={cn(
                'animate-pulse rounded-md border bg-card opacity-100 transition-opacity delay-100 duration-150 ease-out starting:opacity-0',
                className,
            )}
            {...props}
        />
    );
}

function SkeletonRows({
    barClassName,
    className,
    renderRow = (bar) => bar,
}: {
    barClassName: string;
    className?: string;
    renderRow?: (bar: React.ReactElement) => React.ReactNode;
}) {
    return (
        <OpeningShape className={cn('flex flex-col', className)}>
            {ROW_WIDTHS.map((width) => (
                <React.Fragment key={width}>
                    {renderRow(
                        <Skeleton
                            className={cn('shrink-0', barClassName)}
                            style={{ width }}
                        />,
                    )}
                </React.Fragment>
            ))}
        </OpeningShape>
    );
}

function SkeletonText({ lines }: { lines: number }) {
    return (
        <div className="flex flex-col gap-4">
            {Array.from({ length: lines }, (_, line) => (
                <Skeleton
                    key={line}
                    className={cn(
                        'h-4',
                        LINE_WIDTHS[line % LINE_WIDTHS.length],
                    )}
                />
            ))}
        </div>
    );
}

export { Skeleton, SkeletonRows, SkeletonText };

import type { HTMLAttributes } from 'react';

import { cn } from 'cn';

type PersianProps = HTMLAttributes<HTMLElement> & {
    readonly as?: 'div' | 'h1' | 'h2' | 'h3' | 'p' | 'span';
};

export function Persian({
    as: Tag = 'span',
    className,
    ...props
}: PersianProps) {
    return (
        <Tag
            className={cn('font-persian', className)}
            dir="rtl"
            lang="fa"
            {...props}
        />
    );
}

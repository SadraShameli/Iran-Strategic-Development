import { cn } from 'cn';
import type { HTMLAttributes } from 'react';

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

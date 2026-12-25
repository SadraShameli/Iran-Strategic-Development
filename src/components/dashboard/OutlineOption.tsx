'use client';

import type { ReactNode } from 'react';

import { cn } from 'cn';

import type { NavNode } from '~/lib/book/outlineTree';

import { Persian } from '~/components/book/Persian';
import { HERE_MARK } from '~/components/dashboard/hereMark';
import { Button } from '~/components/ui/button';

export interface OutlineOptionProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly isActive: boolean;
    readonly isHere?: boolean;
    readonly node: NavNode;
    readonly onActivate: () => void;
    readonly onDoubleClick?: () => void;
}

export const FIT_WIDTH = '[&_[data-slot=scroll-area-viewport]>div]:block!';

export function optionId(id: string): string {
    return `outline-option-${id}`;
}

export function OutlineOption({
    children,
    className,
    isActive,
    isHere = false,
    node,
    onActivate,
    onDoubleClick,
}: OutlineOptionProps) {
    return (
        <Button
            aria-current={isHere ? 'location' : undefined}
            aria-selected={isActive}
            className={cn(
                'h-auto w-full justify-between gap-3 px-3 py-2 font-normal whitespace-normal',
                isActive && 'bg-accent text-accent-foreground',
                isHere && `relative font-medium ${HERE_MARK}`,
                className,
            )}
            data-active={isActive}
            dir="rtl"
            id={optionId(node.id)}
            onClick={onActivate}
            onDoubleClick={onDoubleClick}
            onMouseDown={(event) => {
                event.preventDefault();
            }}
            role="option"
            tabIndex={-1}
            variant="ghost"
        >
            <Persian className="flex min-w-0 flex-1 items-center justify-between gap-3">
                {children}
            </Persian>
        </Button>
    );
}

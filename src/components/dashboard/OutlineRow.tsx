'use client';

import { cn } from 'cn';
import { ChevronRightIcon, EllipsisIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

import { HERE_MARK } from '~/components/dashboard/hereMark';
import { Button } from '~/components/ui/button';
import { CutTextTooltip } from '~/components/ui/cut-text';
import { SidebarMenuButton, SidebarMenuSub } from '~/components/ui/sidebar';
import { IconTooltip } from '~/components/ui/tooltip';
import { TextDirection } from '~/lib/i18n/Locale';
import { useDirection } from '~/lib/i18n/useDirection';

export enum StickyLevel {
    None = 'none',
    Part = 'part',
    Top = 'top',
    UnderPart = 'under-part',
}

const STICKY: Readonly<Record<StickyLevel, string>> = {
    [StickyLevel.None]: '[--bars-above:4rem] short:[--bars-above:0px]',
    [StickyLevel.Part]: 'pointer-fine:sticky top-0 z-20 short:static',
    [StickyLevel.Top]: 'sticky top-0 z-20 short:static',
    [StickyLevel.UnderPart]:
        'sticky top-0 z-10 [--bars-above:2rem] pointer-fine:top-8 short:static short:[--bars-above:0px]',
};

const END_ROOM = {
    actions: 'pointer-coarse:pe-13',
    both: 'pe-8 pointer-coarse:pe-24',
    none: '',
    toggle: 'pe-8 pointer-coarse:pe-13',
};

const HOVER_ROOM = {
    actions:
        'pointer-fine:group-hover/row:pe-8 pointer-fine:group-has-focus-visible/row:pe-8 pointer-fine:group-has-[[data-row-actions][aria-expanded=true]]/row:pe-8',
    both: 'pointer-fine:group-hover/row:pe-14 pointer-fine:group-has-focus-visible/row:pe-14 pointer-fine:group-has-[[data-row-actions][aria-expanded=true]]/row:pe-14',
    none: '',
    toggle: '',
};

export function OutlineRow({
    actions,
    children,
    sticky = StickyLevel.None,
    toggle,
}: Readonly<{
    actions?: ReactNode;
    children: ReactNode;
    sticky?: StickyLevel;
    toggle?: ReactNode;
}>) {
    return (
        <div
            className={cn('group/row relative bg-sidebar', STICKY[sticky])}
            data-outline-row
        >
            {children}
            <div className="pointer-events-none absolute inset-y-0 inset-e-1 flex items-center gap-0.5 *:pointer-events-auto">
                {actions}
                {toggle}
            </div>
        </div>
    );
}

export function OutlineRowButton({
    className,
    hasActions,
    hasToggle,
    isActive,
    isHere,
    text,
    ...props
}: ComponentProps<typeof SidebarMenuButton> & {
    readonly hasActions: boolean;
    readonly hasToggle: boolean;
    readonly isHere: boolean;
    readonly text: string;
}) {
    const direction = useDirection();
    const room = hasActions
        ? hasToggle
            ? 'both'
            : 'actions'
        : hasToggle
          ? 'toggle'
          : 'none';
    return (
        <CutTextTooltip
            side={direction === TextDirection.RightToLeft ? 'left' : 'right'}
            text={text}
        >
            <SidebarMenuButton
                aria-current={isHere ? 'location' : undefined}
                className={cn(
                    'h-auto min-h-8 py-1 transition-none focus-visible:-outline-offset-3 pointer-coarse:[&>span:last-child]:whitespace-normal',
                    END_ROOM[room],
                    HOVER_ROOM[room],
                    isHere && HERE_MARK,
                    className,
                )}
                isActive={isActive === true || isHere}
                {...props}
            />
        </CutTextTooltip>
    );
}

export function OutlineSubList(
    props: Omit<ComponentProps<typeof SidebarMenuSub>, 'className'>,
) {
    return (
        <SidebarMenuSub
            className="ms-4 me-0 mt-0.5 translate-x-0 gap-0.5 ps-1 pe-0 rtl:translate-x-0"
            {...props}
        />
    );
}

export function RowActions({
    className,
    ...props
}: ComponentProps<typeof Button> & { readonly 'aria-label': string }) {
    return (
        <Button
            className={cn(
                'text-muted-foreground aria-expanded:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:group-has-focus-visible/row:opacity-100',
                className,
            )}
            data-row-actions
            size="icon-xs"
            variant="ghost"
            {...props}
        >
            <EllipsisIcon />
        </Button>
    );
}

export function RowChevron({ isOpen }: Readonly<{ isOpen: boolean }>) {
    return (
        <ChevronRightIcon
            className={cn(
                'size-4 transition-transform',
                isOpen ? 'rotate-90' : 'rtl:rotate-180',
            )}
        />
    );
}

export function RowToggle({
    isOpen,
    label,
    onToggle,
}: Readonly<{ isOpen: boolean; label: string; onToggle: () => void }>) {
    return (
        <IconTooltip label={label}>
            <Button
                aria-expanded={isOpen}
                aria-label={label}
                className="aria-expanded:bg-transparent aria-expanded:hover:bg-accent"
                onClick={onToggle}
                size="icon-xs"
                variant="ghost"
            >
                <RowChevron isOpen={isOpen} />
            </Button>
        </IconTooltip>
    );
}

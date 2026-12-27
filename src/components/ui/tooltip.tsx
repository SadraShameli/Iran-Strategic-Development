'use client';

import { cn } from 'cn';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import * as React from 'react';

import { MarkedText } from '~/components/book/MarkedText';
import { ShortcutKeys } from '~/components/ui/kbd';
import { keysOfShortcut } from '~/lib/i18n/keyPress';

function TooltipProvider({
    delayDuration = 0,
    disableHoverableContent = true,
    ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
    return (
        <TooltipPrimitive.Provider
            data-slot="tooltip-provider"
            delayDuration={delayDuration}
            disableHoverableContent={disableHoverableContent}
            {...props}
        />
    );
}

function Tooltip({
    ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
    return <TooltipPrimitive.Root data-slot="tooltip" {...props} />;
}

function TooltipTrigger({
    canOpen,
    className,
    onFocus,
    onPointerMove,
    ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger> & {
    canOpen?: ((trigger: HTMLElement) => boolean) | undefined;
}) {
    const isRefused = (trigger: HTMLElement) => canOpen?.(trigger) === false;
    return (
        <TooltipPrimitive.Trigger
            data-slot="tooltip-trigger"
            className={cn(
                'disabled:pointer-events-auto disabled:cursor-default',
                className,
            )}
            onFocus={(event) => {
                onFocus?.(event);
                if (
                    !event.currentTarget.matches(':focus-visible') ||
                    isRefused(event.currentTarget)
                ) {
                    event.preventDefault();
                }
            }}
            onPointerMove={(event) => {
                onPointerMove?.(event);
                if (isRefused(event.currentTarget)) event.preventDefault();
            }}
            {...props}
        />
    );
}

function TooltipContent({
    className,
    collisionPadding = 8,
    sideOffset = 0,
    style,
    children,
    ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
    return (
        <TooltipPrimitive.Portal>
            <TooltipPrimitive.Content
                data-slot="tooltip-content"
                arrowPadding={6}
                collisionPadding={collisionPadding}
                sideOffset={sideOffset}
                style={{ ...style, pointerEvents: 'none' }}
                className={cn(
                    'z-50 flex w-fit max-w-[min(20rem,calc(100vw-1rem))] origin-(--radix-tooltip-content-transform-origin) animate-in flex-col items-start gap-0.5 rounded-md bg-foreground px-2.5 py-1.5 text-xs text-background duration-100 fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 pointer-coarse:hidden data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
                    className,
                )}
                {...props}
            >
                {children}
                <TooltipPrimitive.Arrow className="z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground" />
            </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
    );
}

type IconTooltipProps = Omit<
    React.ComponentProps<typeof TooltipContent>,
    'children'
> & {
    canOpen?: ((trigger: HTMLElement) => boolean) | undefined;
    children: React.ReactElement;
    delayDuration?: number;
    description?: React.ReactNode;
    label: React.ReactNode;
    shortcut?: string | undefined;
};

function IconTooltip({
    canOpen,
    children,
    delayDuration,
    description,
    label,
    shortcut,
    ...props
}: IconTooltipProps) {
    return (
        <Tooltip delayDuration={delayDuration}>
            <TooltipTrigger asChild canOpen={canOpen}>
                {children}
            </TooltipTrigger>
            <TooltipContent {...props}>
                <span className="flex items-center gap-2 font-medium">
                    <MarkedText text={label} />
                    {shortcut ? (
                        <ShortcutKeys keys={keysOfShortcut(shortcut)} />
                    ) : null}
                </span>
                {description ? (
                    <span className="opacity-80">
                        <MarkedText text={description} />
                    </span>
                ) : null}
            </TooltipContent>
        </Tooltip>
    );
}

function ReasonTooltip({
    children,
    reason,
}: {
    children: React.ReactElement;
    reason: null | string;
}) {
    return (
        <IconTooltip
            canOpen={() => reason !== null}
            hidden={reason === null}
            label={reason}
        >
            {children}
        </IconTooltip>
    );
}

export {
    IconTooltip,
    ReasonTooltip,
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
};

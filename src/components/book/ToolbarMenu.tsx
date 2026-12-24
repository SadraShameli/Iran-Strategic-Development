'use client';

import { EllipsisIcon } from 'lucide-react';
import { Fragment, type ReactNode, useRef } from 'react';

import { useHiddenTools } from '~/components/book/useHiddenTools';
import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';

export interface ToolbarMenuProps {
    readonly blocks: (
        actions: ToolbarMenuActions,
    ) => readonly ToolbarMenuBlock[];
    readonly className?: string;
    readonly label: string;
}

interface ToolbarMenuActions {
    readonly isHidden: (tool: string) => boolean;
    readonly runAfterClose: (action: () => void) => void;
}

interface ToolbarMenuBlock {
    readonly content: ReactNode;
    readonly isShown: boolean;
    readonly key: string;
}

export function ToolbarMenu({ blocks, className, label }: ToolbarMenuProps) {
    const { isHidden, onOpenChange, triggerRef } =
        useHiddenTools('[role="toolbar"]');
    const pending = useRef<(() => void) | null>(null);
    const runAfterClose = (action: () => void) => {
        pending.current = action;
    };
    return (
        <DropdownMenu onOpenChange={onOpenChange}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                        <Button
                            aria-label={label}
                            className={className}
                            ref={triggerRef}
                            size="icon-sm"
                            variant="outline"
                        >
                            <EllipsisIcon />
                        </Button>
                    </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
            </Tooltip>
            <DropdownMenuContent
                align="end"
                className="min-w-56"
                onCloseAutoFocus={(event) => {
                    const action = pending.current;
                    if (!action) return;
                    pending.current = null;
                    event.preventDefault();
                    action();
                }}
            >
                {blocks({ isHidden, runAfterClose })
                    .filter((block) => block.isShown)
                    .map((block, index) => (
                        <Fragment key={block.key}>
                            {index > 0 ? <DropdownMenuSeparator /> : null}
                            {block.content}
                        </Fragment>
                    ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

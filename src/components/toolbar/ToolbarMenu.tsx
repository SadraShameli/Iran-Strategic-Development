'use client';

import { EllipsisIcon } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';

import { useAfterClose } from '~/components/toolbar/useAfterClose';
import { useHiddenTools } from '~/components/toolbar/useHiddenTools';
import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { IconTooltip } from '~/components/ui/tooltip';

export interface ToolbarMenuProps {
    readonly blocks: (
        actions: ToolbarMenuActions,
    ) => readonly ToolbarMenuBlock[];
    readonly className?: string;
    readonly label: string;
}

interface ToolbarMenuActions {
    readonly isHidden: (tool: string) => boolean;
    readonly openAfterClose: (open: () => void) => void;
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
    const { onCloseAutoFocus, run: runAfterClose } = useAfterClose();
    const openAfterClose = (open: () => void) => {
        runAfterClose(() => {
            triggerRef.current?.focus();
            open();
        });
    };
    return (
        <DropdownMenu onOpenChange={onOpenChange}>
            <IconTooltip label={label}>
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
            </IconTooltip>
            <DropdownMenuContent
                align="end"
                className="min-w-56"
                onCloseAutoFocus={onCloseAutoFocus}
            >
                {blocks({ isHidden, openAfterClose, runAfterClose })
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

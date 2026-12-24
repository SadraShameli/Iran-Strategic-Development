'use client';

import type { LucideIcon } from 'lucide-react';

import { Button } from '~/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';

export interface ControlButtonProps {
    readonly className?: string;
    readonly disabled: boolean;
    readonly icon: LucideIcon;
    readonly label: string;
    readonly onClick: (() => void) | null;
    readonly shortcut?: string;
    readonly tool?: string;
    readonly variant?: 'ghost' | 'outline';
}

export function ControlButton({
    className,
    disabled,
    icon: Icon,
    label,
    onClick,
    shortcut,
    tool,
    variant = 'outline',
}: ControlButtonProps) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    aria-keyshortcuts={shortcut}
                    aria-label={label}
                    className={className}
                    data-tool={tool}
                    disabled={disabled || !onClick}
                    onClick={onClick ?? undefined}
                    size="icon-sm"
                    variant={variant}
                >
                    <Icon />
                </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

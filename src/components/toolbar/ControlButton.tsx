'use client';

import type { LucideIcon } from 'lucide-react';
import type { MouseEvent } from 'react';

import { Button } from '~/components/ui/button';
import { IconTooltip } from '~/components/ui/tooltip';

export interface ControlButtonProps {
    readonly className?: string;
    readonly disabled: boolean;
    readonly icon: LucideIcon;
    readonly label: string;
    readonly onClick: ((event: MouseEvent<HTMLButtonElement>) => void) | null;
    readonly shortcut?: string | undefined;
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
        <IconTooltip label={label} shortcut={shortcut}>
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
        </IconTooltip>
    );
}

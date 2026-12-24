'use client';

import { useTranslations } from 'next-intl';

import type { ViewMode } from '~/components/book/viewer/types';

import { isViewMode } from '~/components/book/viewer/viewMode';
import { VIEW_MODE_OPTIONS, ViewerTool } from '~/components/book/viewerOptions';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';

export interface ViewModeToggleProps {
    readonly className?: string;
    readonly disabled: boolean;
    readonly mode: ViewMode;
    readonly onChange: (mode: ViewMode) => void;
}

export function ViewModeToggle({
    className,
    disabled,
    mode,
    onChange,
}: ViewModeToggleProps) {
    const t = useTranslations('book');
    return (
        <ToggleGroup
            aria-label={t('layout.label')}
            className={className}
            data-tool={ViewerTool.Layout}
            disabled={disabled}
            onValueChange={(value) => {
                if (isViewMode(value)) onChange(value);
            }}
            size="sm"
            type="single"
            value={mode}
            variant="outline"
        >
            {VIEW_MODE_OPTIONS.map(({ icon: Icon, label, mode: value }) => (
                <Tooltip key={value}>
                    <TooltipTrigger asChild>
                        <ToggleGroupItem
                            aria-label={t(label)}
                            className="px-1.5 aria-checked:bg-accent aria-checked:text-accent-foreground dark:aria-checked:bg-accent"
                            value={value}
                        >
                            <Icon className="size-4" />
                        </ToggleGroupItem>
                    </TooltipTrigger>
                    <TooltipContent>{t(label)}</TooltipContent>
                </Tooltip>
            ))}
        </ToggleGroup>
    );
}

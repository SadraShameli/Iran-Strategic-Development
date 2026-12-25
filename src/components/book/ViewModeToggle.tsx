'use client';

import { useTranslations } from 'next-intl';

import type { ViewMode } from '~/components/book/viewer/types';

import { isViewMode } from '~/components/book/viewer/viewMode';
import {
    TOOL_PLACE,
    VIEW_MODE_OPTIONS,
    ViewerTool,
} from '~/components/book/viewerOptions';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { IconTooltip } from '~/components/ui/tooltip';

export interface ViewModeToggleProps {
    readonly disabled: boolean;
    readonly mode: ViewMode;
    readonly onChange: (mode: ViewMode) => void;
}

export function ViewModeToggle({
    disabled,
    mode,
    onChange,
}: ViewModeToggleProps) {
    const t = useTranslations('book');
    return (
        <ToggleGroup
            aria-label={t('layout.label')}
            className={TOOL_PLACE[ViewerTool.Layout]}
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
                <IconTooltip key={value} label={t(label)}>
                    <ToggleGroupItem
                        aria-label={t(label)}
                        className="px-1.5 aria-checked:bg-accent aria-checked:text-accent-foreground dark:aria-checked:bg-accent"
                        value={value}
                    >
                        <Icon className="size-4" />
                    </ToggleGroupItem>
                </IconTooltip>
            ))}
        </ToggleGroup>
    );
}

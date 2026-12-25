'use client';

import { useTranslations } from 'next-intl';

import {
    PAGE_SCOPE_OPTIONS,
    TOOL_PLACE,
    ViewerTool,
} from '~/components/book/viewerOptions';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { IconTooltip } from '~/components/ui/tooltip';
import { isPageScope, type PageScope } from '~/lib/book/pageScope';

export interface PageScopeToggleProps {
    readonly onChange: (scope: PageScope) => void;
    readonly scope: PageScope;
}

export function PageScopeToggle({ onChange, scope }: PageScopeToggleProps) {
    const t = useTranslations('book');
    return (
        <ToggleGroup
            aria-label={t('scope.label')}
            className={TOOL_PLACE[ViewerTool.PageScope]}
            data-tool={ViewerTool.PageScope}
            onValueChange={(value) => {
                if (isPageScope(value)) onChange(value);
            }}
            size="sm"
            type="single"
            value={scope}
            variant="outline"
        >
            {PAGE_SCOPE_OPTIONS.map((item) => (
                <IconTooltip key={item.scope} label={t(item.title)}>
                    <ToggleGroupItem
                        aria-label={t(item.title)}
                        className="px-2.5 text-xs aria-checked:bg-accent aria-checked:text-accent-foreground dark:aria-checked:bg-accent"
                        value={item.scope}
                    >
                        {t(item.label)}
                    </ToggleGroupItem>
                </IconTooltip>
            ))}
        </ToggleGroup>
    );
}

'use client';

import { useTranslations } from 'next-intl';

import {
    PAGE_SCOPE_OPTIONS,
    ViewerTool,
} from '~/components/book/viewerOptions';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { isPageScope, type PageScope } from '~/lib/book/pageScope';

export interface PageScopeToggleProps {
    readonly className?: string;
    readonly onChange: (scope: PageScope) => void;
    readonly scope: PageScope;
}

export function PageScopeToggle({
    className,
    onChange,
    scope,
}: PageScopeToggleProps) {
    const t = useTranslations('book');
    return (
        <ToggleGroup
            aria-label={t('scope.label')}
            className={className}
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
                <ToggleGroupItem
                    aria-label={t(item.title)}
                    className="px-2.5 text-xs aria-checked:bg-accent aria-checked:text-accent-foreground dark:aria-checked:bg-accent"
                    key={item.scope}
                    title={t(item.title)}
                    value={item.scope}
                >
                    {t(item.label)}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}

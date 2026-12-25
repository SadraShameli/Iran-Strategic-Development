'use client';

import { useTranslations } from 'next-intl';

import type { PageSpan } from '~/lib/book/snapshot';

import { ViewerStrip } from '~/components/book/ViewerStrip';
import { Button } from '~/components/ui/button';
import { useFormat } from '~/lib/i18n/useFormat';

export interface ScopeStripProps {
    readonly onShowAll: () => void;
    readonly pages: PageSpan;
}

export function ScopeStrip({ onShowAll, pages }: ScopeStripProps) {
    const t = useTranslations('book.scope');
    const format = useFormat();
    return (
        <ViewerStrip>
            <p className="text-sm text-muted-foreground" role="status">
                {t('only', { pages: format.range(pages) })}
            </p>
            <Button onClick={onShowAll} size="sm" variant="outline">
                {t('allTitle')}
            </Button>
        </ViewerStrip>
    );
}

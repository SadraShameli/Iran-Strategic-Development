'use client';

import { cn } from 'cn';
import { NotebookTextIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { BookLeaf } from '~/lib/book/editing/bookStructure';

import { Badge } from '~/components/ui/badge';
import { EntryKind } from '~/lib/book/snapshot';
import { useFormat } from '~/lib/i18n/useFormat';

export function LeafBadge({
    className,
    leaf,
}: Readonly<{ className?: string; leaf: BookLeaf }>) {
    return (
        <Badge
            className={cn(
                'h-5 min-w-5 shrink-0 justify-center px-1 tabular-nums',
                className,
            )}
            variant="secondary"
        >
            <LeafSign leaf={leaf} />
        </Badge>
    );
}

export function LeafSign({ leaf }: Readonly<{ leaf: BookLeaf }>) {
    const t = useTranslations('common.entry');
    const format = useFormat();
    return leaf.kind === EntryKind.Note ? (
        <NotebookTextIcon aria-label={t('note')} />
    ) : (
        format.number(leaf.chapter.number)
    );
}

export function PlannedBadge({ className }: Readonly<{ className?: string }>) {
    const t = useTranslations('common.entry');
    return (
        <Badge
            className={cn(
                'shrink-0 font-normal text-muted-foreground',
                className,
            )}
            variant="outline"
        >
            {t('planned')}
        </Badge>
    );
}

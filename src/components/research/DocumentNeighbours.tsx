'use client';

import { ArrowLeftIcon, ArrowRightIcon, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { Neighbours } from '~/lib/book/research/researchBrowse';
import type { ResearchIndexEntry } from '~/lib/book/research/researchIndex';

import { useListHref } from '~/components/research/ResearchDocuments';
import { Item, ItemContent } from '~/components/ui/item';
import { researchHref } from '~/lib/book/research/researchLocation';
import { Link } from '~/lib/i18n/navigation';

export function DocumentNeighbours({
    neighbours: { next, previous },
}: Readonly<{ neighbours: Neighbours }>) {
    const t = useTranslations('research.reader');
    if (next === null && previous === null) return null;
    return (
        <nav
            aria-label={t('otherDocuments')}
            className="px-4 pt-4 pb-10 @2xl:px-6"
        >
            <div className="mx-auto grid max-w-text gap-3 border-t pt-6 @2xl:grid-cols-2">
                {previous ? (
                    <NeighbourLink
                        entry={previous}
                        icon={ArrowLeftIcon}
                        label={t('previous')}
                    />
                ) : null}
                {next ? (
                    <NeighbourLink
                        className="flex-row-reverse text-end @2xl:col-start-2"
                        entry={next}
                        icon={ArrowRightIcon}
                        label={t('next')}
                    />
                ) : null}
            </div>
        </nav>
    );
}

function NeighbourLink({
    className,
    entry,
    icon: Icon,
    label,
}: Readonly<{
    className?: string;
    entry: ResearchIndexEntry;
    icon: LucideIcon;
    label: string;
}>) {
    const hrefWith = useListHref();
    return (
        <Item asChild className={className} variant="outline">
            <Link href={hrefWith(researchHref({ doc: entry.id }))}>
                <Icon
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                />
                <ItemContent className="min-w-0">
                    <span className="text-xs text-muted-foreground">
                        {label}
                    </span>
                    <span className="font-persian font-medium wrap-anywhere">
                        <bdi lang="fa">{entry.title}</bdi>
                    </span>
                </ItemContent>
            </Link>
        </Item>
    );
}

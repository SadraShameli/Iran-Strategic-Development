'use client';

import { useTranslations } from 'next-intl';

import type { SearchHit } from '~/lib/book/search/BookSearch';

import { Persian } from '~/components/book/Persian';
import { HighlightedSnippet } from '~/components/search/HighlightedSnippet';
import { BLOCK_KIND_LABELS } from '~/components/search/searchChoices';
import { snippetDirection } from '~/components/search/snippetDirection';
import { Badge } from '~/components/ui/badge';
import { Item, ItemContent, ItemHeader } from '~/components/ui/item';
import { type BookLeaf, leafEntry } from '~/lib/book/editing/bookStructure';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

export function ResultCard({
    hit,
    href,
    leaf,
}: Readonly<{ hit: SearchHit; href: string; leaf: BookLeaf | undefined }>) {
    const t = useTranslations('search');
    const format = useFormat();
    return (
        <Item
            asChild
            className="gap-1.5 bg-card group-aria-selected:border-ring/60 group-aria-selected:bg-accent/40"
            size="sm"
            variant="outline"
        >
            <Link href={href} tabIndex={-1}>
                <ItemHeader
                    className="text-xs text-muted-foreground"
                    dir={snippetDirection(hit.snippet)}
                >
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                        {leaf ? (
                            <Persian className="font-medium text-foreground">
                                {leafEntry(leaf).label}
                            </Persian>
                        ) : null}
                        <bdi>{format.pageRange(hit.pages)}</bdi>
                    </span>
                    <Badge variant="secondary">
                        {t(BLOCK_KIND_LABELS[hit.kind])}
                    </Badge>
                </ItemHeader>
                <ItemContent>
                    <HighlightedSnippet
                        className="text-[0.9375rem]"
                        segments={hit.snippet}
                    />
                </ItemContent>
            </Link>
        </Item>
    );
}

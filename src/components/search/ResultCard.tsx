'use client';

import { useTranslations } from 'next-intl';

import { BookText } from '~/components/book/BookText';
import { HighlightedSnippet } from '~/components/search/HighlightedSnippet';
import { BLOCK_KIND_LABELS } from '~/components/search/searchChoices';
import { snippetDirection } from '~/components/search/snippetDirection';
import { Badge } from '~/components/ui/badge';
import { Item, ItemContent, ItemHeader } from '~/components/ui/item';
import { type BookLeaf, leafEntry } from '~/lib/book/editing/bookStructure';
import type { SearchHit } from '~/lib/book/search/BookSearch';
import { Link } from '~/lib/i18n/navigation';
import { useDirection } from '~/lib/i18n/useDirection';
import { useFormat } from '~/lib/i18n/useFormat';

export function ResultCard({
    hit,
    href,
    id,
    isActive,
    leaf,
    onMouseMove,
}: Readonly<{
    hit: SearchHit;
    href: string;
    id: string;
    isActive: boolean;
    leaf: BookLeaf | undefined;
    onMouseMove: () => void;
}>) {
    const t = useTranslations('search');
    const direction = useDirection();
    const format = useFormat();
    return (
        <Item
            aria-selected={isActive}
            asChild
            className="gap-1.5 bg-card aria-selected:border-ring/60 aria-selected:bg-accent/40"
            id={id}
            onMouseMove={onMouseMove}
            role="option"
            size="sm"
            variant="outline"
        >
            <Link href={href} tabIndex={-1}>
                <ItemHeader
                    className="text-xs text-muted-foreground"
                    dir={snippetDirection(hit.snippet)}
                >
                    <span
                        className="flex min-w-0 flex-wrap items-center gap-x-2"
                        dir={direction}
                    >
                        {leaf ? (
                            <BookText
                                className="font-medium text-foreground"
                                text={leafEntry(leaf).label}
                            />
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

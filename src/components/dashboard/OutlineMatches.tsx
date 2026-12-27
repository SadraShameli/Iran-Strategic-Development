'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';

import { BookText } from '~/components/book/BookText';
import { FIT_WIDTH, OutlineOption } from '~/components/dashboard/OutlineOption';
import { HighlightedSnippet } from '~/components/search/HighlightedSnippet';
import { NothingFound } from '~/components/state/NothingFound';
import { ScrollArea } from '~/components/ui/scroll-area';
import type { PickerHit } from '~/lib/book/outlinePicker';
import type { NavNode } from '~/lib/book/outlineTree';
import { isolated } from '~/lib/i18n/bidi';

export const MATCHES_ID = 'outline-results';

export function OutlineMatches({
    activeId,
    hits,
    onActivate,
    onGo,
}: Readonly<{
    activeId: null | string;
    hits: readonly PickerHit[];
    onActivate: (node: NavNode) => void;
    onGo: (node: NavNode) => void;
}>) {
    const t = useTranslations('dashboard.navigator');
    if (hits.length === 0) return <NothingFound hint={t('noMatchHint')} />;
    return (
        <ScrollArea className={cn('min-h-0 flex-1', FIT_WIDTH)}>
            <div
                aria-label={t('headingsFound')}
                className="flex flex-col gap-0.5 p-2"
                id={MATCHES_ID}
                role="listbox"
            >
                {hits.map(({ node, path, title }) => (
                    <OutlineOption
                        isActive={node.id === activeId}
                        key={node.id}
                        node={node}
                        onActivate={() => {
                            onActivate(node);
                            onGo(node);
                        }}
                    >
                        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                            <HighlightedSnippet
                                className="w-full text-start text-sm/6"
                                segments={title}
                            />
                            {path.length > 0 ? (
                                <BookText
                                    className="w-full text-start text-xs text-muted-foreground"
                                    text={path
                                        .map(({ label, title }) =>
                                            isolated(label || title),
                                        )
                                        .join(' › ')}
                                />
                            ) : null}
                        </span>
                    </OutlineOption>
                ))}
            </div>
        </ScrollArea>
    );
}

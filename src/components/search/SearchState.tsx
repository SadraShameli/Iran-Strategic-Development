'use client';

import { SearchXIcon, TextSearchIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { MouseEvent } from 'react';

import { LongWait } from '~/components/moving/LongWait';
import { NothingFound } from '~/components/state/NothingFound';
import { StateMessage } from '~/components/state/StateMessage';
import { Button } from '~/components/ui/button';
import { Item, ItemHeader } from '~/components/ui/item';
import { Skeleton, SkeletonRows } from '~/components/ui/skeleton';

export function SearchState({
    isLoading,
    isNarrowed,
    isReady,
    onReset,
    query,
    total,
}: Readonly<{
    isLoading: boolean;
    isNarrowed: boolean;
    isReady: boolean;
    onReset: (event: MouseEvent) => void;
    query: string;
    total: null | number;
}>) {
    const t = useTranslations('search');
    if (!isLoading && !isReady) {
        return (
            <StateMessage
                description={t('unavailableHint')}
                icon={<SearchXIcon />}
                title={t('results.unavailable')}
            />
        );
    }
    if (query.trim() === '') {
        return (
            <StateMessage
                description={t('results.startHint')}
                icon={<TextSearchIcon />}
                title={t('results.start')}
            />
        );
    }
    if (isLoading) return <LoadingResults />;
    if (total === 0) {
        return (
            <NothingFound
                action={
                    isNarrowed ? (
                        <Button onClick={onReset} size="sm" variant="outline">
                            {t('results.reset')}
                        </Button>
                    ) : null
                }
                hint={t(
                    isNarrowed
                        ? 'results.noMatchesNarrowed'
                        : 'results.noMatchesHint',
                )}
            />
        );
    }
    return null;
}

function LoadingResults() {
    return (
        <>
            <LongWait isWaiting />
            <SkeletonRows
                barClassName="h-5"
                className="gap-2"
                renderRow={(bar) => (
                    <Item className="gap-3 bg-card" variant="outline">
                        <ItemHeader>
                            <Skeleton className="h-4 w-28" />
                            <Skeleton className="h-5 w-16 rounded-full" />
                        </ItemHeader>
                        {bar}
                    </Item>
                )}
            />
        </>
    );
}

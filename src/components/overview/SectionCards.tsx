'use client';

import type { ReactNode } from 'react';

import { cn } from 'cn';
import {
    BookTextIcon,
    ClockIcon,
    FileTextIcon,
    LibraryIcon,
    type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
} from '~/components/ui/card';
import { type BookSnapshot, BuildState } from '~/lib/book/snapshot';
import { useFormat } from '~/lib/i18n/useFormat';

interface StatCardProps {
    readonly footer: ReactNode;
    readonly icon: LucideIcon;
    readonly state?: BuildState;
    readonly title: string;
    readonly value: string;
}

export function SectionCards({
    now,
    snapshot,
}: Readonly<{ now: number; snapshot: BookSnapshot }>) {
    const t = useTranslations('overview.cards');
    const format = useFormat();
    const { book, build, builtAt, stats } = snapshot;
    const isFailed = build.state === BuildState.Failed;
    const written = stats.chapters - stats.plannedChapters;

    return (
        <div className="grid grid-cols-2 gap-3 @3xl/main:grid-cols-4">
            <StatCard
                footer={t('pagesDetail')}
                icon={FileTextIcon}
                title={t('pages')}
                value={format.count(book.pageCount)}
            />
            <StatCard
                footer={t('characters', {
                    characters: format.count(stats.characters),
                })}
                icon={BookTextIcon}
                title={t('words')}
                value={format.count(stats.words)}
            />
            <StatCard
                footer={t('chaptersDetail', {
                    noteCount: stats.notes,
                    notes: format.count(stats.notes),
                    planned: format.count(stats.plannedChapters),
                    written: format.count(written),
                })}
                icon={LibraryIcon}
                title={t('chapters')}
                value={format.count(stats.chapters)}
            />
            <StatCard
                footer={t(isFailed ? 'updateFailed' : 'updatedDetail')}
                icon={ClockIcon}
                state={build.state}
                title={t('updated')}
                value={
                    builtAt === null
                        ? t('neverUpdated')
                        : format.relativeTime(builtAt, now)
                }
            />
        </div>
    );
}

function StatCard({ footer, icon: Icon, state, title, value }: StatCardProps) {
    return (
        <Card
            className="@container/stat min-w-0 gap-1 py-3"
            data-state={state}
            size="sm"
        >
            <CardHeader className="gap-0">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                    <Icon aria-hidden className="size-3.5 shrink-0" />
                    {title}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <span className="text-base font-semibold whitespace-nowrap @min-[15rem]/stat:text-xl">
                    {value}
                </span>
                <span
                    className={cn(
                        'w-full text-xs text-subtle-foreground @min-[15rem]/stat:w-auto',
                        state === BuildState.Failed && 'text-destructive',
                    )}
                >
                    {footer}
                </span>
            </CardContent>
        </Card>
    );
}

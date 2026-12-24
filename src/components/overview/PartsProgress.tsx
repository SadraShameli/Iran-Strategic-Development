'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Bar, type BarShapeProps, BarStack, Rectangle } from 'recharts';

import type { PartProgress } from '~/lib/book/overview/partProgress';

import { Persian } from '~/components/book/Persian';
import { BarPlot } from '~/components/overview/BarPlot';
import { partChaptersHref } from '~/components/overview/chapterFilter';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';
import { TextDirection } from '~/lib/i18n/Locale';
import { Link, usePathname } from '~/lib/i18n/navigation';
import { useDirection } from '~/lib/i18n/useDirection';
import { useFormat } from '~/lib/i18n/useFormat';

const PROGRESS_COLORS = {
    planned: { color: 'var(--planned)' },
    written: { color: 'var(--foreground)' },
};

const SEGMENT_GAP = 2;

const TIP_RADIUS: Record<TextDirection, [number, number, number, number]> = {
    [TextDirection.LeftToRight]: [0, 3, 3, 0],
    [TextDirection.RightToLeft]: [3, 0, 0, 3],
};

export function PartsProgress({
    parts,
}: Readonly<{ parts: readonly PartProgress[] }>) {
    const t = useTranslations('overview.charts');
    const format = useFormat();
    const direction = useDirection();
    const written = parts.reduce((sum, part) => sum + part.written, 0);
    const total = parts.reduce((sum, part) => sum + part.total, 0);
    const longest = Math.max(...parts.map((part) => part.total));
    return (
        <Card
            className="@container/chart min-w-0 [--planned:oklch(0.8_0_0)] dark:[--planned:oklch(0.45_0_0)]"
            size="sm"
        >
            <CardHeader>
                <CardTitle>{t('progress')}</CardTitle>
                <CardDescription>
                    {t('progressDetail', {
                        total: format.count(total),
                        totalCount: total,
                        written: format.count(written),
                    })}
                </CardDescription>
                <CardAction className="flex gap-3 text-xs text-muted-foreground">
                    <LegendKey className="bg-foreground" label={t('written')} />
                    <LegendKey
                        className="bg-(--planned)"
                        label={t('planned')}
                    />
                </CardAction>
            </CardHeader>
            <CardContent className="flex flex-1">
                <div className="relative flex flex-1">
                    <ol
                        aria-label={t('progress')}
                        className="flex flex-1 flex-col"
                    >
                        {parts.map((part) => (
                            <ProgressRow key={part.key} progress={part} />
                        ))}
                    </ol>
                    <div className="pointer-events-none absolute inset-x-0 top-2.5 -bottom-2.5 @md/chart:inset-y-0 @md/chart:inset-s-1/2 @md/chart:inset-e-14">
                        <BarPlot
                            config={PROGRESS_COLORS}
                            longest={longest}
                            rows={parts}
                        >
                            <BarStack radius={TIP_RADIUS[direction]}>
                                <Bar
                                    dataKey="written"
                                    fill="var(--color-written)"
                                    isAnimationActive={false}
                                    shape={(bar: BarShapeProps) => (
                                        <Rectangle
                                            {...bar}
                                            width={
                                                parts[bar.index]?.planned
                                                    ? withGap(bar.width)
                                                    : bar.width
                                            }
                                        />
                                    )}
                                />
                                <Bar
                                    dataKey="planned"
                                    fill="var(--color-planned)"
                                    isAnimationActive={false}
                                />
                            </BarStack>
                        </BarPlot>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

function LegendKey({
    className,
    label,
}: Readonly<{ className: string; label: string }>) {
    return (
        <span className="flex items-center gap-1.5">
            <span
                aria-hidden
                className={cn('size-2 shrink-0 rounded-[2px]', className)}
            />
            {label}
        </span>
    );
}

function ProgressRow({ progress }: Readonly<{ progress: PartProgress }>) {
    const t = useTranslations('overview.charts');
    const table = useTranslations('overview.table');
    const format = useFormat();
    const pathname = usePathname();
    const params = useSearchParams();
    const { part, planned, total, written } = progress;
    const counts = {
        planned: format.count(planned),
        total: format.count(total),
        totalCount: total,
        written: format.count(written),
    };
    return (
        <li className="relative min-h-12 flex-1 @md/chart:min-h-8">
            <Tooltip>
                <TooltipTrigger asChild>
                    <Link
                        className="absolute -inset-x-2 inset-y-0 flex justify-between gap-2 rounded-md px-2 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring @max-md/chart:pt-1 @md/chart:items-center @md/chart:gap-0"
                        href={partChaptersHref(
                            pathname,
                            new URLSearchParams(params),
                            part?.number ?? null,
                        )}
                    >
                        <span className="flex min-w-0 gap-2 @md/chart:w-1/2 @md/chart:pe-4">
                            <span className="min-w-4 shrink-0 text-subtle-foreground tabular-nums">
                                {part ? format.number(part.number) : null}
                            </span>
                            {part ? (
                                <Persian className="truncate">
                                    {part.title}
                                </Persian>
                            ) : (
                                <span className="truncate">
                                    {table('withoutPart')}
                                </span>
                            )}
                        </span>
                        <span
                            aria-hidden
                            className="shrink-0 text-xs/5 font-medium tabular-nums"
                        >
                            {t('share', counts)}
                        </span>
                        <span className="sr-only">{t('part', counts)}</span>
                    </Link>
                </TooltipTrigger>
                <TooltipContent className="flex-col items-start gap-0.5">
                    {part ? (
                        <Persian className="font-medium">
                            {part.label}: {part.title}
                        </Persian>
                    ) : (
                        <span className="font-medium">
                            {table('withoutPart')}
                        </span>
                    )}
                    <span className="opacity-80">{t('split', counts)}</span>
                </TooltipContent>
            </Tooltip>
        </li>
    );
}

function withGap(width: number): number {
    return Math.sign(width) * Math.max(0, Math.abs(width) - SEGMENT_GAP);
}

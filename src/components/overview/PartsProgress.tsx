'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import type { PartProgress } from '~/lib/book/overview/partProgress';

import { Persian } from '~/components/book/Persian';
import { partChaptersHref } from '~/components/overview/chapterFilter';
import { ChartCard } from '~/components/overview/ChartCard';
import { ChartRow } from '~/components/overview/ChartRow';
import { ProgressPlot } from '~/components/overview/LazyPlots';
import { useAnchorNavigation } from '~/hooks/useAnchorNavigation';
import { usePathname } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

export function PartsProgress({
    parts,
}: Readonly<{ parts: readonly PartProgress[] }>) {
    const t = useTranslations('overview.charts');
    const table = useTranslations('overview.table');
    const format = useFormat();
    const goToAnchor = useAnchorNavigation();
    const pathname = usePathname();
    const params = useSearchParams();
    const written = parts.reduce((sum, part) => sum + part.written, 0);
    const total = parts.reduce((sum, part) => sum + part.total, 0);
    const longest = Math.max(...parts.map((part) => part.total));
    const rowOf = ({ key, part, planned, total, written }: PartProgress) => {
        const counts = {
            planned: format.count(planned),
            total: format.count(total),
            totalCount: total,
            written: format.count(written),
        };
        const href = partChaptersHref(
            pathname,
            new URLSearchParams(params),
            part?.number ?? null,
        );
        return (
            <ChartRow
                bar={
                    <>
                        <ProgressPlot
                            longest={longest}
                            row={{ key, planned, written }}
                        />
                        <span className="min-w-12 shrink-0 text-end">
                            {t('share', counts)}
                        </span>
                    </>
                }
                description={t('openPart')}
                href={href}
                key={key}
                number={part ? format.number(part.number) : null}
                onNavigate={goToAnchor(href)}
                spoken={t('part', counts)}
                title={
                    part ? (
                        <Persian className="ltr:text-end">{part.title}</Persian>
                    ) : (
                        table('withoutPart')
                    )
                }
            />
        );
    };
    return (
        <ChartCard
            description={t('progressDetail', {
                total: format.count(total),
                totalCount: total,
                written: format.count(written),
            })}
            legend={
                <span className="flex gap-3 text-xs text-muted-foreground">
                    <LegendKey className="bg-foreground" label={t('written')} />
                    <LegendKey className="bg-input" label={t('planned')} />
                </span>
            }
            title={t('progress')}
        >
            {parts.map((part) => rowOf(part))}
        </ChartCard>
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

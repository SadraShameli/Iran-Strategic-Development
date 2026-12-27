'use client';

import { useTranslations } from 'next-intl';

import type { ChapterLength } from '~/lib/book/overview/chapterLengths';

import { scopeHref } from '~/components/book/bookLocation';
import { Persian } from '~/components/book/Persian';
import { ChartCard } from '~/components/overview/ChartCard';
import { ChartRow } from '~/components/overview/ChartRow';
import { LengthPlot } from '~/components/overview/LazyPlots';
import { useFormat } from '~/lib/i18n/useFormat';

export function ChapterLengths({
    chapters,
}: Readonly<{ chapters: readonly ChapterLength[] }>) {
    const t = useTranslations('overview.charts');
    const format = useFormat();
    const total = chapters.reduce((sum, { words }) => sum + words, 0);
    const longest = Math.max(...chapters.map(({ words }) => words));
    return (
        <ChartCard
            description={t('lengthsDetail', {
                chapterCount: chapters.length,
                chapters: format.count(chapters.length),
                words: format.count(total),
            })}
            title={t('lengths')}
        >
            {chapters.map(({ key, pages, scope, title, words }) => (
                <ChartRow
                    bar={<LengthPlot longest={longest} row={{ key, words }} />}
                    description={t('ofBook', {
                        pages: format.pageRange(pages),
                        share: format.percent(words / total),
                    })}
                    href={scopeHref(scope)}
                    key={key}
                    number={format.number(scope.number)}
                    spoken={t('words', {
                        wordCount: words,
                        words: format.count(words),
                    })}
                    title={<Persian className="ltr:text-end">{title}</Persian>}
                />
            ))}
        </ChartCard>
    );
}

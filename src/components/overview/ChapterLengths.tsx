'use client';

import { useTranslations } from 'next-intl';
import { Bar, LabelList } from 'recharts';

import type { ChapterLength } from '~/lib/book/overview/chapterLengths';

import { scopeHref } from '~/components/book/bookLocation';
import { Persian } from '~/components/book/Persian';
import { BarPlot } from '~/components/overview/BarPlot';
import { ChartCard } from '~/components/overview/ChartCard';
import { ChartRow } from '~/components/overview/ChartRow';
import { useFormat } from '~/lib/i18n/useFormat';

const WORDS_COLOR = { words: { color: 'var(--foreground)' } };
const VALUE_SPACE = 56;
const SHORTEST_BAR = 2;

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
                    bar={
                        <BarPlot
                            config={WORDS_COLOR}
                            longest={longest}
                            row={{ key, words }}
                            tipSpace={VALUE_SPACE}
                        >
                            <Bar
                                dataKey="words"
                                fill="var(--color-words)"
                                isAnimationActive={false}
                                minPointSize={SHORTEST_BAR}
                                radius={[0, 3, 3, 0]}
                            >
                                <LabelList
                                    dataKey="words"
                                    fill="var(--foreground)"
                                    formatter={(value) =>
                                        typeof value === 'number'
                                            ? format.count(value)
                                            : value
                                    }
                                    offset={8}
                                    position="right"
                                />
                            </Bar>
                        </BarPlot>
                    }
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

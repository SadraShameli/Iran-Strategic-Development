'use client';

import { useTranslations } from 'next-intl';
import { Bar, LabelList } from 'recharts';

import type { ChapterLength } from '~/lib/book/overview/chapterLengths';

import { scopeHref } from '~/components/book/bookLocation';
import { Persian } from '~/components/book/Persian';
import { BarPlot } from '~/components/overview/BarPlot';
import {
    Card,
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
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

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
        <Card className="@container/chart min-w-0" size="sm">
            <CardHeader>
                <CardTitle>{t('lengths')}</CardTitle>
                <CardDescription>
                    {t('lengthsDetail', {
                        chapterCount: chapters.length,
                        chapters: format.count(chapters.length),
                        words: format.count(total),
                    })}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1">
                <div className="relative flex flex-1">
                    <ol
                        aria-label={t('lengths')}
                        className="flex flex-1 flex-col"
                    >
                        {chapters.map((chapter) => (
                            <LengthRow chapter={chapter} key={chapter.key} />
                        ))}
                    </ol>
                    <div className="pointer-events-none absolute inset-x-0 top-2.5 -bottom-2.5 @md/chart:inset-y-0 @md/chart:inset-s-1/2">
                        <BarPlot
                            config={{ words: { color: 'var(--foreground)' } }}
                            longest={longest}
                            rows={chapters}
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
                                    className="font-medium tabular-nums"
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
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

function LengthRow({ chapter }: Readonly<{ chapter: ChapterLength }>) {
    const t = useTranslations('overview.charts');
    const format = useFormat();
    const { label, pages, scope, title, words } = chapter;
    return (
        <li className="relative min-h-12 flex-1 @md/chart:min-h-8">
            <Tooltip>
                <TooltipTrigger asChild>
                    <Link
                        className="absolute -inset-x-2 inset-y-0 flex rounded-md px-2 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring @max-md/chart:pt-1 @md/chart:items-center"
                        href={scopeHref(scope)}
                    >
                        <span className="flex w-full min-w-0 gap-2 @md/chart:w-1/2 @md/chart:pe-4">
                            <span className="min-w-4 shrink-0 text-subtle-foreground tabular-nums">
                                {format.number(scope.number)}
                            </span>
                            <Persian className="truncate">{title}</Persian>
                        </span>
                        <span className="sr-only">
                            {t('words', {
                                wordCount: words,
                                words: format.count(words),
                            })}
                        </span>
                    </Link>
                </TooltipTrigger>
                <TooltipContent className="flex-col items-start gap-0.5">
                    <Persian className="font-medium">{title}</Persian>
                    <span className="flex gap-2 opacity-80">
                        <Persian>{label}</Persian>
                        <span>{format.pageRange(pages)}</span>
                    </span>
                </TooltipContent>
            </Tooltip>
        </li>
    );
}

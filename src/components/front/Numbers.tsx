import { useLocale, useTranslations } from 'next-intl';

import { CountUp } from '~/components/front/CountUp';
import { GridCells } from '~/components/front/GridCells';
import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { type FrontPlan, planTotals } from '~/lib/front/frontPlan';
import { LocaleFormat } from '~/lib/i18n/LocaleFormat';

export function Numbers({ plan }: Readonly<{ plan: FrontPlan }>) {
    const t = useTranslations('front.numbers');
    const format = new LocaleFormat(
        useLocale(),
        useTranslations('common.format'),
    );
    const totals = planTotals(plan);
    const facts = [
        {
            id: 'documents',
            text: t('documents.text'),
            title: t('documents.title'),
            value: plan.documents,
        },
        {
            id: 'countries',
            text: t('countries.text'),
            title: t('countries.title'),
            value: plan.countries,
        },
        {
            id: 'written',
            text: t('written.text'),
            title: t('written.title'),
            value: totals.written,
        },
        {
            id: 'chapters',
            text: t('chapters.text', {
                loose: format.number(totals.loose),
                looseCount: totals.loose,
                partCount: totals.parts,
                parts: format.number(totals.parts),
            }),
            title: t('chapters.title'),
            value: totals.chapters,
        },
    ];
    return (
        <div className="front-gutter bg-background pt-[13vh] pb-[4vh]">
            <SectionHeading className="front-enter text-center">
                {t.rich('heading', MARKS)}
            </SectionHeading>
            <div className="mt-11 grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3.5">
                {facts.map(({ id, text, title, value }, index) => (
                    <Card
                        className="front-enter relative gap-1.5 overflow-clip rounded-2xl bg-linear-to-b from-card to-card/40 py-5 shadow-none lg:py-6 dark:border-transparent"
                        key={id}
                    >
                        <GridCells
                            className="front-card-grid absolute inset-0 size-full"
                            columns={9}
                            count={5}
                            id={`numbers-${id}`}
                            rows={6}
                            seed={index + 5}
                            size={28}
                        />
                        <CardHeader className="relative px-4.5 lg:px-6.5">
                            <CardTitle>{title}</CardTitle>
                        </CardHeader>
                        <CardContent className="relative flex flex-1 flex-col justify-between gap-3 px-4.5 text-sm/relaxed text-muted-foreground lg:px-6.5 lg:text-[0.95rem]">
                            <p>{text}</p>
                            <CountUp value={value} />
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}

'use client';

import { cn } from 'cn';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, useEffect } from 'react';

import type {
    LocalizedTitle,
    ShownChapter,
    ShownPlan,
} from '~/lib/front/frontPlan';

import { keepInPlace } from '~/components/front/keepInPlace';
import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';
import { useStory } from '~/components/front/StoryProvider';
import { WholeWords } from '~/components/front/WholeWords';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '~/components/ui/accordion';
import { directionOf } from '~/lib/i18n/Locale';
import { useFormat } from '~/lib/i18n/useFormat';

export function PlanParts({ plan }: Readonly<{ plan: ShownPlan }>) {
    const t = useTranslations('front.plan');
    const format = useFormat();
    const story = useStory();
    const { looseChapters, parts } = plan;

    useEffect(() => {
        story.update({ layer: 0 });
    }, [story]);

    const looseAfter = (partsBefore: number) =>
        looseChapters
            .filter((chapter) => chapter.partsBefore === partsBefore)
            .map((chapter) => (
                <ChapterLine
                    chapter={chapter}
                    className="border-b px-1.5 py-4 text-lg font-medium text-muted-foreground last:border-b-0"
                    key={chapter.title.text}
                />
            ));

    return (
        <div
            className="front-gutter grid gap-x-10 pt-[13vh] pb-[12vh] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]"
            data-story="plan"
        >
            <div data-story="calm">
                <SectionHeading>
                    {t.rich('heading', {
                        ...MARKS,
                        partCount: parts.length,
                        parts: format.number(parts.length),
                    })}
                </SectionHeading>
                <p className="mt-3 max-w-140 text-lg/loose text-balance text-muted-foreground">
                    {t('lead')}
                </p>
            </div>
            <div
                className="my-6 h-[min(40svh,20rem)] lg:sticky lg:top-16 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:my-0 lg:h-[calc(100svh-4rem)]"
                data-story="plan-stage"
            />
            <div className="min-w-0 lg:mt-9" data-story="calm">
                <Accordion
                    className="border-y [overflow-anchor:none]"
                    collapsible
                    defaultValue={parts[0]?.title.text}
                    onValueChange={(title) => {
                        const layer = parts.findIndex(
                            (part) => part.title.text === title,
                        );
                        story.update({ layer: layer === -1 ? null : layer });
                    }}
                    type="single"
                >
                    {parts.map(({ chapters, title }, index) => (
                        <Fragment key={title.text}>
                            {looseAfter(index)}
                            <AccordionItem value={title.text}>
                                <AccordionTrigger
                                    className="items-center px-1.5 text-lg font-medium text-muted-foreground hover:text-foreground hover:no-underline data-[state=open]:text-foreground"
                                    onClick={(event) => {
                                        keepInPlace(event.currentTarget);
                                    }}
                                >
                                    <span className="flex min-w-0 flex-1 items-baseline justify-between gap-x-4 max-sm:flex-col">
                                        <BookTitle title={title} />
                                        <span className="shrink-0 text-sm font-normal whitespace-nowrap">
                                            {t('chapters', {
                                                count: chapters.length,
                                                shown: format.number(
                                                    chapters.length,
                                                ),
                                            })}
                                        </span>
                                    </span>
                                </AccordionTrigger>
                                <AccordionContent>
                                    <ol className="grid gap-2.5 px-2 text-base">
                                        {chapters.map((chapter) => (
                                            <li key={chapter.title.text}>
                                                <ChapterLine
                                                    chapter={chapter}
                                                />
                                            </li>
                                        ))}
                                    </ol>
                                </AccordionContent>
                            </AccordionItem>
                        </Fragment>
                    ))}
                    {looseAfter(parts.length)}
                </Accordion>
            </div>
        </div>
    );
}

function BookTitle({ title }: Readonly<{ title: LocalizedTitle }>) {
    const locale = useLocale();
    const className = 'max-w-full min-w-0';
    return title.locale === locale ? (
        <span className={className}>
            <WholeWords>{title.text}</WholeWords>
        </span>
    ) : (
        <span
            className={className}
            dir={directionOf(title.locale)}
            lang={title.locale}
        >
            <WholeWords>{title.text}</WholeWords>
        </span>
    );
}

function ChapterLine({
    chapter: { isWritten, title },
    className,
}: Readonly<{ chapter: ShownChapter; className?: string }>) {
    const t = useTranslations('front.plan');
    return (
        <div
            className={cn('group flex items-baseline gap-3', className)}
            data-written={isWritten ? '' : undefined}
        >
            <span className="size-2 shrink-0 rounded-full border-[1.5px] border-muted-foreground group-data-written:border-success group-data-written:bg-success" />
            <BookTitle title={title} />
            <span className="ms-auto ps-3 text-sm font-normal whitespace-nowrap text-muted-foreground group-data-written:text-success-foreground">
                {t(isWritten ? 'written' : 'planned')}
            </span>
        </div>
    );
}

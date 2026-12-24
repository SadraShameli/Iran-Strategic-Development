'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect } from 'react';

import type { LocalizedTitle, ShownPart } from '~/lib/front/frontPlan';

import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';
import { useStory } from '~/components/front/StoryProvider';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '~/components/ui/accordion';
import { directionOf } from '~/lib/i18n/Locale';
import { useFormat } from '~/lib/i18n/useFormat';

export function PlanParts({
    parts,
}: Readonly<{ parts: readonly ShownPart[] }>) {
    const t = useTranslations('front.plan');
    const format = useFormat();
    const story = useStory();

    useEffect(() => {
        story.update({ layer: 0 });
    }, [story]);

    return (
        <div
            className="front-gutter grid gap-10 pt-[13vh] pb-[15vh] lg:grid-cols-[1.05fr_1fr]"
            data-story="plan"
        >
            <div>
                <SectionHeading>
                    {t.rich('heading', {
                        ...MARKS,
                        partCount: parts.length,
                        parts: format.number(parts.length),
                    })}
                </SectionHeading>
                <p className="mt-3 max-w-140 text-lg/loose text-muted-foreground">
                    {t('lead')}
                </p>
                <Accordion
                    className="mt-9 border-y"
                    collapsible
                    defaultValue={parts[0]?.title.text}
                    onValueChange={(title) => {
                        const layer = parts.findIndex(
                            (part) => part.title.text === title,
                        );
                        if (layer !== -1) story.update({ layer });
                    }}
                    type="single"
                >
                    {parts.map(({ chapters, title }, layer) => (
                        <AccordionItem
                            className="bg-background/70"
                            key={title.text}
                            onPointerEnter={() => {
                                story.update({ layer });
                            }}
                            value={title.text}
                        >
                            <AccordionTrigger className="items-center px-1.5 text-lg font-medium text-muted-foreground hover:text-foreground hover:no-underline data-[state=open]:text-foreground">
                                <BookTitle title={title} />
                                <span className="ms-auto text-xs font-normal whitespace-nowrap">
                                    {t('chapters', {
                                        count: chapters.length,
                                        shown: format.number(chapters.length),
                                    })}
                                </span>
                            </AccordionTrigger>
                            <AccordionContent>
                                <ol className="grid gap-2.5 px-2 text-base">
                                    {chapters.map((chapter) => (
                                        <Chapter
                                            isWritten={chapter.isWritten}
                                            key={chapter.title.text}
                                            title={chapter.title}
                                        />
                                    ))}
                                </ol>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </div>
        </div>
    );
}

function BookTitle({ title }: Readonly<{ title: LocalizedTitle }>) {
    const locale = useLocale();
    return title.locale === locale ? (
        <span>{title.text}</span>
    ) : (
        <span dir={directionOf(title.locale)} lang={title.locale}>
            {title.text}
        </span>
    );
}

function Chapter({
    isWritten,
    title,
}: Readonly<{ isWritten: boolean; title: LocalizedTitle }>) {
    const t = useTranslations('front.plan');
    return (
        <li
            className="group flex items-center gap-3"
            data-written={isWritten ? '' : undefined}
        >
            <span className="size-2 shrink-0 rounded-full border-[1.5px] border-muted-foreground group-data-written:border-success group-data-written:bg-success" />
            <BookTitle title={title} />
            <span className="ms-auto ps-3 text-xs whitespace-nowrap text-muted-foreground group-data-written:text-success-foreground">
                {t(isWritten ? 'written' : 'planned')}
            </span>
        </li>
    );
}

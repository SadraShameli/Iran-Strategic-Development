'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';
import { useStory, useStoryValue } from '~/components/front/StoryProvider';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';

const CYCLES = [
    {
        name: 'names.exams',
        steps: [
            'steps.exams.one',
            'steps.exams.two',
            'steps.exams.three',
            'steps.exams.four',
            'steps.exams.five',
            'steps.exams.six',
        ],
    },
    {
        name: 'names.inequality',
        steps: [
            'steps.inequality.one',
            'steps.inequality.two',
            'steps.inequality.three',
            'steps.inequality.four',
            'steps.inequality.five',
            'steps.inequality.six',
        ],
    },
    {
        name: 'names.trust',
        steps: [
            'steps.trust.one',
            'steps.trust.two',
            'steps.trust.three',
            'steps.trust.four',
            'steps.trust.five',
            'steps.trust.six',
        ],
    },
    {
        name: 'names.burnout',
        steps: [
            'steps.burnout.one',
            'steps.burnout.two',
            'steps.burnout.three',
            'steps.burnout.four',
            'steps.burnout.five',
        ],
    },
] as const;

export function Cycles() {
    const t = useTranslations('front.cycles');
    const story = useStory();
    const turn = useStoryValue((snapshot) => snapshot.turn);
    const isHeld = useStoryValue((snapshot) => snapshot.isHeld);
    const [chosen, setChosen] = useState<{ name: string; since: number }>(
        () => ({ name: CYCLES[0].name, since: story.current.turn }),
    );
    return (
        <div
            className="front-gutter min-h-[max(46rem,100svh)] pt-20 pb-6 text-center lg:pt-24"
            data-story="cycle"
        >
            <Tabs
                className="grid min-h-[max(36rem,calc(100svh-11.5rem))] grid-rows-[auto_auto_1fr] justify-items-center gap-5"
                onValueChange={(name) => {
                    story.update({ turn: turn + 1 });
                    setChosen({ name, since: turn + 1 });
                }}
                value={chosen.name}
            >
                <SectionHeading>{t.rich('heading', MARKS)}</SectionHeading>
                <TabsList
                    aria-label={t('label')}
                    className="max-w-full flex-wrap rounded-3xl border bg-card p-1 group-data-[orientation=horizontal]/tabs:h-auto lg:rounded-full"
                >
                    {CYCLES.map(({ name }) => (
                        <TabsTrigger
                            className="h-9 rounded-full px-4 data-[state=active]:bg-accent max-lg:flex-none max-lg:px-3 dark:data-[state=active]:border-transparent dark:data-[state=active]:bg-accent"
                            key={name}
                            value={name}
                        >
                            {t(name)}
                        </TabsTrigger>
                    ))}
                </TabsList>
                {CYCLES.map(({ name, steps }) => {
                    const step = (turn - chosen.since) % steps.length;
                    const current = steps.at(step) ?? steps[0];
                    return (
                        <TabsContent
                            className="grid w-full grid-rows-[1fr_auto] gap-6"
                            key={name}
                            value={name}
                        >
                            <div
                                className="grid min-h-64 place-items-center"
                                data-story="cycle-stage"
                            >
                                <p
                                    className="front-turn max-w-[7.5em] text-2xl/normal font-medium text-balance lg:text-[2.7rem]"
                                    key={current}
                                >
                                    {t(current)}
                                </p>
                            </div>
                            <ol className="flex flex-wrap justify-center gap-2">
                                {steps.map((key, index) => (
                                    <li key={key}>
                                        <Badge
                                            className="h-auto rounded-2xl px-3 py-1 text-center text-sm font-normal whitespace-normal text-muted-foreground transition-colors duration-500 data-active:border-signal data-active:bg-signal/20 data-active:text-foreground"
                                            data-active={
                                                index === step ? '' : undefined
                                            }
                                            variant="outline"
                                        >
                                            {t(key)}
                                        </Badge>
                                    </li>
                                ))}
                            </ol>
                        </TabsContent>
                    );
                })}
            </Tabs>
            <Button
                aria-pressed={isHeld}
                className="mt-5 h-8 gap-1.5 rounded-full px-3 text-sm shadow-xs"
                onClick={() => {
                    story.update({ isHeld: !isHeld });
                }}
                size="sm"
                variant="outline"
            >
                {t(isHeld ? 'resume' : 'stop')}
            </Button>
        </div>
    );
}

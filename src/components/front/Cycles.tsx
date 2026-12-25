'use client';

import { PauseIcon, PlayIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';
import { useStory, useStoryValue } from '~/components/front/StoryProvider';
import { Button } from '~/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { useFormat } from '~/lib/i18n/useFormat';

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
const EDGE = 8;

export function Cycles() {
    const t = useTranslations('front.cycles');
    const format = useFormat();
    const story = useStory();
    const turn = useStoryValue((snapshot) => snapshot.turn);
    const isHeld = useStoryValue((snapshot) => snapshot.isHeld);
    const [chosen, setChosen] = useState<{ name: string; since: number }>(
        () => ({ name: CYCLES[0].name, since: story.current.turn }),
    );
    const cycle = CYCLES.find(({ name }) => name === chosen.name) ?? CYCLES[0];
    const step = (turn - chosen.since) % cycle.steps.length;
    const current = cycle.steps.at(step) ?? cycle.steps[0];
    return (
        <Tabs
            className="front-gutter front-cycles"
            data-story="cycle"
            onValueChange={(name) => {
                story.update({ turn: turn + 1 });
                setChosen({ name, since: turn + 1 });
            }}
            value={chosen.name}
        >
            <div
                className="front-cycles-head"
                data-edge={EDGE}
                data-story="calm"
            >
                <SectionHeading className="max-[24rem]:text-2xl short:text-2xl">
                    {t.rich('heading', MARKS)}
                </SectionHeading>
                <TabsList
                    aria-label={t('label')}
                    className="front-cycles-tabs mt-3 grid w-full rounded-2xl p-1 group-data-[orientation=horizontal]/tabs:h-auto lg:mt-5 short:mt-2"
                >
                    {CYCLES.map(({ name }) => (
                        <TabsTrigger
                            className="min-h-9 rounded-xl px-1.5 text-center leading-tight text-balance whitespace-normal sm:px-3"
                            key={name}
                            value={name}
                        >
                            {t(name)}
                        </TabsTrigger>
                    ))}
                </TabsList>
            </div>
            <div className="front-ring" data-story="cycle-stage">
                <div aria-hidden data-edge={EDGE} data-story="calm">
                    <p
                        className="front-ring-text front-turn font-medium text-balance"
                        key={current}
                    >
                        {t(current)}
                    </p>
                </div>
            </div>
            <div
                className="front-cycles-steps"
                data-edge={EDGE}
                data-story="calm"
            >
                <div className="grid">
                    {CYCLES.map(({ name, steps }) => (
                        <TabsContent
                            className="[grid-area:1/1] data-[state=inactive]:invisible"
                            forceMount
                            key={name}
                            tabIndex={-1}
                            value={name}
                        >
                            <ol className="front-steps">
                                {steps.map((key, index) => (
                                    <li key={key}>
                                        <Button
                                            aria-current={
                                                key === current
                                                    ? 'step'
                                                    : undefined
                                            }
                                            className="front-step group rounded-full p-1 text-start font-normal text-muted-foreground aria-[current]:text-foreground pointer-coarse:min-w-11"
                                            onClick={() => {
                                                const ahead =
                                                    (index -
                                                        step +
                                                        steps.length) %
                                                    steps.length;
                                                story.update({
                                                    isHeld: true,
                                                    turn: turn + ahead,
                                                });
                                            }}
                                            variant="ghost"
                                        >
                                            <span className="grid size-8 shrink-0 place-items-center rounded-full border transition-colors duration-500 group-aria-[current]:border-signal group-aria-[current]:bg-signal/20">
                                                {format.number(index + 1)}
                                            </span>
                                            <span className="front-step-text">
                                                {t(key)}
                                            </span>
                                        </Button>
                                    </li>
                                ))}
                            </ol>
                        </TabsContent>
                    ))}
                </div>
                <Button
                    className="mt-2 rounded-full px-4 lg:mt-5 short:mt-2"
                    onClick={() => {
                        story.update({ isHeld: !isHeld });
                    }}
                    variant="outline"
                >
                    {isHeld ? <PlayIcon /> : <PauseIcon />}
                    {t(isHeld ? 'resume' : 'stop')}
                </Button>
            </div>
        </Tabs>
    );
}

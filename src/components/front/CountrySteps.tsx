'use client';

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type MouseEvent, useRef } from 'react';

import { COUNTRIES } from '~/components/front/countries';
import { LightTrail } from '~/components/front/LightTrail';
import { clamp } from '~/components/front/scene/easing';
import { Button } from '~/components/ui/button';
import { IconTooltip } from '~/components/ui/tooltip';

const LAST = COUNTRIES.length - 1;
const TRAVEL_MS = 1000;
const STEPS = [
    { by: -1, icon: ChevronLeftIcon, label: 'previous' },
    { by: 1, icon: ChevronRightIcon, label: 'next' },
] as const;

export function CountrySteps({ place }: Readonly<{ place: number }>) {
    const t = useTranslations('front.lands');
    const aim = useRef({ at: -TRAVEL_MS, index: 0 });

    const go = (
        { currentTarget, timeStamp }: MouseEvent<HTMLElement>,
        index: number,
    ) => {
        aim.current = { at: timeStamp, index };
        scrollToCountry(currentTarget, index);
    };
    const step = (event: MouseEvent<HTMLElement>, by: number) => {
        const { at, index } = aim.current;
        const from = event.timeStamp - at < TRAVEL_MS ? index : place;
        const goal = clamp(from + by, 0, LAST);
        if (goal !== from) go(event, goal);
    };
    const [previous, next] = STEPS.map(({ by, icon: Icon, label }) => (
        <IconTooltip key={label} label={t(label)}>
            <Button
                aria-disabled={place === (by < 0 ? 0 : LAST)}
                aria-label={t(label)}
                className="hidden shrink-0 rounded-full aria-disabled:opacity-40 pointer-coarse:@max-[31rem]/steps:inline-flex"
                onClick={(event) => {
                    step(event, by);
                }}
                size="icon"
                variant="outline"
            >
                <Icon className="rtl:rotate-180" />
            </Button>
        </IconTooltip>
    ));
    return (
        <div className="front-lands-steps @container/steps mt-3 lg:mt-5 short:mt-1">
            <div className="flex items-center gap-3">
                {previous}
                <div className="relative flex min-w-0 flex-1 gap-1.5">
                    {COUNTRIES.map((country, index) => {
                        const name = t(`countries.${country}.name`);
                        return (
                            <IconTooltip key={country} label={name}>
                                <Button
                                    aria-current={index === place}
                                    aria-label={name}
                                    className="group h-7 min-w-0 flex-1 p-0 hover:bg-transparent dark:hover:bg-transparent pointer-coarse:@max-[31rem]/steps:invisible"
                                    onClick={(event) => {
                                        go(event, index);
                                    }}
                                    variant="ghost"
                                >
                                    <span
                                        className="pointer-events-none visible h-0.5 w-full rounded-full bg-border transition-colors duration-500 group-hover:bg-muted-foreground data-passed:bg-faint"
                                        data-passed={
                                            index <= place ? '' : undefined
                                        }
                                    />
                                </Button>
                            </IconTooltip>
                        );
                    })}
                    <LightTrail
                        className="top-[calc(50%-0.5px)] [--passed:0%]"
                        story="lands-trail"
                    />
                </div>
                {next}
            </div>
        </div>
    );
}

function scrollToCountry(button: HTMLElement, index: number): void {
    const stage = button.closest<HTMLElement>('[data-story="lands"]');
    if (!stage) return;
    const { height, top } = stage.getBoundingClientRect();
    const progress = (index / LAST + 0.02) / 1.04;
    globalThis.scrollTo({
        top: top + scrollY + (height - innerHeight) * progress,
    });
}

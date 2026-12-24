'use client';

import { useTranslations } from 'next-intl';

import { COUNTRIES } from '~/components/front/countries';
import { LightTrail } from '~/components/front/LightTrail';
import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';
import { useStoryValue } from '~/components/front/StoryProvider';
import { Button } from '~/components/ui/button';

const LAST = COUNTRIES.length - 1;

export function Lands() {
    const t = useTranslations('front.lands');
    const place = useStoryValue((snapshot) => snapshot.place);
    return (
        <div className="h-[760vh]" data-story="lands">
            <div className="front-gutter sticky top-0 grid h-svh items-center gap-10 overflow-clip pt-16 max-lg:content-end max-lg:pb-5 lg:grid-cols-2">
                <div>
                    <SectionHeading className="max-lg:text-2xl lg:max-xl:text-4xl/snug short:text-2xl">
                        {t.rich('heading', MARKS)}
                    </SectionHeading>
                    <p className="mt-3 max-w-140 text-lg/loose text-muted-foreground max-lg:hidden short:hidden">
                        {t('lead')}
                    </p>
                    <ul className="mt-2 grid min-h-74 lg:mt-7 lg:min-h-68 short:mt-2 short:min-h-0">
                        {COUNTRIES.map((country, index) => (
                            <li
                                className="front-country [grid-area:1/1]"
                                data-place={
                                    index === place
                                        ? 'here'
                                        : index < place
                                          ? 'before'
                                          : 'after'
                                }
                                key={country}
                            >
                                <h3 className="text-4xl/snug font-medium lg:text-5xl/snug xl:text-6xl/snug short:text-4xl/snug">
                                    {t(`countries.${country}.name`)}
                                </h3>
                                <div className="mt-3 grid grid-cols-2 rounded-xl border bg-card/85 text-sm/relaxed lg:text-base/relaxed short:text-sm/relaxed">
                                    <Verdict
                                        label={t('gain')}
                                        text={t(`countries.${country}.gain`)}
                                        tone="bg-success"
                                    />
                                    <Verdict
                                        label={t('risk')}
                                        text={t(`countries.${country}.risk`)}
                                        tone="bg-warning"
                                    />
                                </div>
                            </li>
                        ))}
                    </ul>
                    <div className="relative mt-3 flex gap-1.5 lg:mt-6 short:mt-3">
                        {COUNTRIES.map((country, index) => (
                            <Button
                                aria-current={index === place}
                                aria-label={t(`countries.${country}.name`)}
                                className="group h-7 flex-1 p-0 hover:bg-transparent dark:hover:bg-transparent"
                                key={country}
                                onClick={(event) => {
                                    scrollToCountry(event.currentTarget, index);
                                }}
                                variant="ghost"
                            >
                                <span
                                    className="h-0.5 w-full rounded-full bg-border transition-colors duration-500 group-hover:bg-muted-foreground data-passed:bg-faint"
                                    data-passed={
                                        index <= place ? '' : undefined
                                    }
                                />
                            </Button>
                        ))}
                        <LightTrail
                            className="top-[calc(50%-0.5px)] [--passed:0%]"
                            story="lands-trail"
                        />
                    </div>
                </div>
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

function Verdict({
    label,
    text,
    tone,
}: Readonly<{ label: string; text: string; tone: string }>) {
    return (
        <div className="min-w-0 p-3.5 wrap-break-word not-first:border-s max-[24rem]:hyphens-auto lg:px-6 lg:py-4.5">
            <p className="mb-1 flex items-center gap-2 font-semibold">
                <span className={`size-2 rounded-full ${tone}`} />
                {label}
            </p>
            <p>{text}</p>
        </div>
    );
}

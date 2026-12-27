'use client';

import type { ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import { COUNTRIES } from '~/components/front/countries';
import { CountrySteps } from '~/components/front/CountrySteps';
import { GlobeOutline } from '~/components/front/GlobeOutline';
import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';
import { useStoryValue } from '~/components/front/StoryProvider';
import { WholeWords } from '~/components/front/WholeWords';
import { useFormat } from '~/lib/i18n/useFormat';

export function Lands({ children }: Readonly<{ children?: ReactNode }>) {
    const t = useTranslations('front.lands');
    const place = useStoryValue((snapshot) => snapshot.place);
    return (
        <div className="h-[760vh]" data-story="lands">
            <div className="front-gutter front-lands sticky top-0 h-svh overflow-clip">
                <div
                    className="front-lands-stage relative size-full min-h-0"
                    data-story="lands-stage"
                >
                    <GlobeOutline />
                </div>
                <div data-story="calm">
                    <SectionHeading className="front-lands-heading max-lg:text-2xl lg:max-xl:text-4xl/snug short:text-2xl">
                        {t.rich('heading', MARKS)}
                    </SectionHeading>
                    <p className="front-lands-lead mt-3 max-w-140 text-lg/loose text-balance text-muted-foreground max-lg:hidden short:hidden">
                        {t('lead')}
                    </p>
                    {children}
                    <ul className="mt-2 grid lg:mt-6 short:mt-1">
                        {COUNTRIES.map((country, index) => (
                            <li
                                className="front-country grid grid-rows-[auto_1fr] [grid-area:1/1]"
                                data-place={
                                    index === place
                                        ? 'here'
                                        : index < place
                                          ? 'before'
                                          : 'after'
                                }
                                key={country}
                            >
                                <h3 className="front-lands-name text-4xl/snug font-medium lg:text-5xl/snug xl:text-6xl/snug short:text-3xl/snug">
                                    {t(`countries.${country}.name`)}
                                </h3>
                                <div className="front-lands-card mt-3 grid grid-cols-2 rounded-xl border bg-card/85 text-sm/relaxed lg:text-base/relaxed short:mt-2 short:text-sm/relaxed">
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
                    <CountrySteps place={place} />
                </div>
            </div>
        </div>
    );
}

export function StudiedLands({ studied }: Readonly<{ studied: number }>) {
    const t = useTranslations('front.lands');
    const format = useFormat();
    if (studied <= COUNTRIES.length) return null;
    return (
        <p className="front-lands-choice mt-1 text-sm text-balance text-muted-foreground lg:mt-2">
            {t('selection', {
                shown: format.number(COUNTRIES.length),
                studied: format.number(studied),
            })}
        </p>
    );
}

function Verdict({
    label,
    text,
    tone,
}: Readonly<{ label: string; text: string; tone: string }>) {
    return (
        <div className="front-verdict min-w-0 p-3.5 not-first:border-s lg:px-6 lg:py-4.5 short:py-2.5">
            <p className="mb-1 flex items-center gap-2 font-semibold max-[24rem]:gap-1 short:mb-0">
                <span className={`size-2 shrink-0 rounded-full ${tone}`} />
                {label}
            </p>
            <p className="text-pretty">
                <WholeWords>{text}</WholeWords>
            </p>
        </div>
    );
}

'use client';

import { useLocale, useTranslations } from 'next-intl';

import { LightTrail } from '~/components/front/LightTrail';
import { MARKS } from '~/components/front/marks';
import { SectionHeading } from '~/components/front/SectionHeading';
import { useStoryValue } from '~/components/front/StoryProvider';
import { firstYearIn, horizonYears } from '~/components/front/years';
import { useFormat } from '~/lib/i18n/useFormat';

const STEPS = ['first', 'second', 'third'] as const;
const WHEELS = ['thousands', 'hundreds', 'tens', 'ones'] as const;
const DIGITS = Array.from({ length: 11 }, (_, index) => index);

export function Horizons() {
    const t = useTranslations('front.horizons');
    const format = useFormat();
    const locale = useLocale();
    const reached = useStoryValue((snapshot) => snapshot.horizon);
    const years = horizonYears(locale);
    const last = format.number(years[2]);
    return (
        <>
            <div className="front-gutter pt-[8vh] pb-[6vh] text-center">
                <div data-story="calm">
                    <SectionHeading>
                        {t.rich('heading', { ...MARKS, year: last })}
                    </SectionHeading>
                </div>
            </div>
            <div className="h-[520vh]" data-story="horizons">
                <div className="front-gutter front-horizons sticky top-0 h-svh overflow-clip">
                    <div
                        aria-label={t('span', {
                            from: format.number(firstYearIn(locale)),
                            to: last,
                        })}
                        className="front-year mx-auto flex w-fit leading-none font-semibold"
                        data-story="calm"
                        dir="ltr"
                        role="img"
                    >
                        {WHEELS.map((wheel) => (
                            <span
                                className="front-digit block text-center"
                                data-story="digit"
                                key={wheel}
                            >
                                {DIGITS.map((digit) => (
                                    <span className="block" key={digit}>
                                        {format.number(digit % 10)}
                                    </span>
                                ))}
                            </span>
                        ))}
                    </div>
                    <div
                        className="size-full min-h-0"
                        data-story="horizons-stage"
                    />
                    <div className="front-horizon-text" data-story="calm">
                        <div className="relative border-t">
                            <div
                                aria-hidden
                                className="front-horizon-columns flex justify-between pt-4 text-sm font-semibold text-muted-foreground"
                            >
                                {[firstYearIn(locale), ...years].map(
                                    (year, index) => (
                                        <span
                                            className="w-fit transition-colors duration-500 data-reached:text-foreground"
                                            data-reached={
                                                index <= reached
                                                    ? ''
                                                    : undefined
                                            }
                                            data-story="horizon-stop"
                                            key={year}
                                        >
                                            {format.number(year)}
                                        </span>
                                    ),
                                )}
                            </div>
                            <LightTrail
                                className="top-0 [--passed:60%]"
                                story="horizon-trail"
                            />
                        </div>
                        <ol className="front-horizon-columns grid max-lg:mt-2">
                            {STEPS.map((step, index) => (
                                <li
                                    className="front-horizon text-muted-foreground max-lg:text-center lg:pe-6"
                                    data-current={
                                        index === Math.max(0, reached - 1)
                                            ? ''
                                            : undefined
                                    }
                                    data-reached={
                                        index < reached ? '' : undefined
                                    }
                                    key={step}
                                >
                                    <p className="sr-only">
                                        {format.number(
                                            years[index] ?? years[2],
                                        )}
                                    </p>
                                    <h3 className="front-horizon-title text-lg/relaxed font-semibold text-balance transition-colors duration-500 in-data-reached:text-foreground">
                                        {t(`${step}.title`)}
                                    </h3>
                                    <p className="text-[0.95rem] text-balance">
                                        {t(`${step}.text`)}
                                    </p>
                                </li>
                            ))}
                        </ol>
                        <p className="mt-4 text-sm text-balance text-muted-foreground max-lg:text-center short:mt-2">
                            {t('note')}
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}

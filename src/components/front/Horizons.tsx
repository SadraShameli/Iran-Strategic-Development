'use client';

import { useLocale, useTranslations } from 'next-intl';

import { LightTrail } from '~/components/front/LightTrail';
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
    return (
        <div className="h-[520vh]" data-story="horizons">
            <div className="front-gutter sticky top-0 grid h-svh grid-rows-[auto_1fr_auto] overflow-clip pt-[calc(4rem+4vh)] pb-7">
                <div
                    aria-label={t('span', {
                        from: format.number(firstYearIn(locale)),
                        to: format.number(years[2]),
                    })}
                    className="front-year flex justify-center text-[clamp(4.4rem,11vw,10.5rem)] leading-none font-semibold lg:short:text-[clamp(4.4rem,min(11vw,100svh-20.5rem),10.5rem)]"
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
                <span />
                <div>
                    <div className="relative">
                        <ol className="grid border-t bg-linear-to-b from-transparent to-background to-30% lg:grid-cols-3">
                            {STEPS.map((step, index) => (
                                <li
                                    className="front-horizon pt-4.5 text-muted-foreground max-lg:text-center lg:pe-7"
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
                                    <p className="text-sm font-semibold">
                                        {format.number(
                                            years[index] ?? years[2],
                                        )}
                                    </p>
                                    <h3 className="text-lg/relaxed font-semibold text-balance transition-colors duration-500 in-data-reached:text-foreground">
                                        {t(`${step}.title`)}
                                    </h3>
                                    <p className="text-[0.95rem]">
                                        {t(`${step}.text`)}
                                    </p>
                                </li>
                            ))}
                        </ol>
                        <LightTrail
                            className="top-0 [--passed:60%]"
                            story="horizon-trail"
                        />
                    </div>
                    <p className="mt-4 text-sm text-muted-foreground max-lg:text-center">
                        {t('note')}
                    </p>
                </div>
            </div>
        </div>
    );
}

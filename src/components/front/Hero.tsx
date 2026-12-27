import type { ReactNode } from 'react';

import { ArrowDownIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { GridCells } from '~/components/front/GridCells';
import { FrontSection } from '~/components/front/sections';
import { type PlanPresence, WhenPlanned } from '~/components/front/WhenPlanned';
import { Button } from '~/components/ui/button';

export function Hero({ hasPlan }: Readonly<{ hasPlan: PlanPresence }>) {
    const t = useTranslations('front.hero');
    return (
        <section className="front-gutter front-hero relative overflow-clip">
            <GridCells
                className="front-grid absolute inset-0 -z-10 size-full"
                columns={34}
                count={34}
                id="hero-grid"
                rows={16}
                seed={3}
                size={48}
            />
            <div data-edge={16} data-story="calm">
                <h1 className="front-hero-title leading-[1.32] font-medium text-balance text-muted-foreground">
                    <span className="front-rise block">{t('lineOne')}</span>
                    <span className="front-rise block [--order:1]">
                        {t.rich('lineTwo', { mark: underlined })}
                    </span>
                </h1>
                <p className="front-hero-lead front-rise mt-5 max-w-140 text-lg/loose text-pretty text-muted-foreground [--order:3] max-[24rem]:mt-3 max-[24rem]:text-base/7 rtl:mt-7 short:mt-3 short:text-base/7">
                    {t('lead')}
                </p>
                <div className="front-hero-actions front-rise mt-7 flex flex-wrap gap-3 [--order:4] max-[24rem]:mt-4 max-[24rem]:gap-2 short:mt-4">
                    <Button
                        asChild
                        className="max-[24rem]:flex-auto max-[24rem]:px-5"
                        size="pill"
                    >
                        <a href={`#${FrontSection.Problem}`}>
                            {t('why')}
                            <ArrowDownIcon />
                        </a>
                    </Button>
                    <WhenPlanned hasPlan={hasPlan}>
                        <Button
                            asChild
                            className="bg-signal text-white hover:bg-[color-mix(in_oklab,var(--signal)_85%,black)] max-[24rem]:flex-auto max-[24rem]:px-5"
                            size="pill"
                        >
                            <a href={`#${FrontSection.Plan}`}>{t('plan')}</a>
                        </Button>
                    </WhenPlanned>
                </div>
            </div>
            <div className="size-full min-h-0" data-story="hero-stage" />
        </section>
    );
}

function underlined(chunks: ReactNode) {
    return (
        <strong className="relative inline-block font-medium text-foreground">
            {chunks}
            <svg
                aria-hidden
                className="front-scribble absolute -inset-x-1 bottom-[-0.12em] h-[0.3em] w-[calc(100%+0.5rem)] overflow-visible fill-none stroke-current ltr:-scale-x-100 rtl:bottom-[-0.3em]"
                preserveAspectRatio="none"
                strokeLinecap="round"
                strokeWidth={3.4}
                viewBox="0 0 400 30"
            >
                <path
                    d="M396 9C270 1 120 4 5 13C90 10 190 11 262 15C214 16 176 20 150 26"
                    pathLength={1}
                />
            </svg>
        </strong>
    );
}

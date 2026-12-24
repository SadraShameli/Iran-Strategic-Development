import type { ReactNode } from 'react';

import { ArrowDownIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { GridCells } from '~/components/front/GridCells';
import { FrontSection } from '~/components/front/sections';
import { Button } from '~/components/ui/button';

export function Hero({ hasPlan }: Readonly<{ hasPlan: boolean }>) {
    const t = useTranslations('front.hero');
    return (
        <section className="front-gutter relative min-h-[max(45rem,100svh)] overflow-clip pt-[calc(4rem+clamp(2.75rem,9vh,5.75rem))] text-center">
            <GridCells
                className="front-grid absolute inset-0 -z-10 size-full"
                columns={34}
                count={34}
                id="hero-grid"
                rows={16}
                seed={3}
                size={48}
            />
            <h1 className="text-[clamp(2.3rem,6vw,5.5rem)] leading-[1.32] font-medium text-muted-foreground ltr:text-[clamp(1.8rem,6vw,5.5rem)]">
                <span className="front-rise block">{t('lineOne')}</span>
                <span className="front-rise block [--order:1]">
                    {t.rich('lineTwo', { mark: underlined })}
                </span>
            </h1>
            <p className="front-rise mx-auto mt-5 max-w-140 text-lg/loose text-pretty text-muted-foreground [--order:3]">
                {t('lead')}
            </p>
            <div
                className="front-rise mt-7 flex flex-wrap justify-center gap-3 [--order:4]"
                data-story="hero-end"
            >
                <Button asChild className="h-11 rounded-full px-7" size="lg">
                    <a href={`#${FrontSection.Problem}`}>
                        {t('why')}
                        <ArrowDownIcon />
                    </a>
                </Button>
                {hasPlan ? (
                    <Button
                        asChild
                        className="h-11 rounded-full bg-signal px-7 text-white hover:bg-[color-mix(in_oklab,var(--signal)_85%,black)]"
                        size="lg"
                    >
                        <a href={`#${FrontSection.Plan}`}>{t('plan')}</a>
                    </Button>
                ) : null}
            </div>
        </section>
    );
}

function underlined(chunks: ReactNode) {
    return (
        <strong className="relative inline-block font-medium text-foreground">
            {chunks}
            <svg
                aria-hidden
                className="front-scribble absolute -inset-x-1 bottom-[-0.12em] h-[0.3em] w-[calc(100%+0.5rem)] overflow-visible fill-none stroke-current ltr:-scale-x-100"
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

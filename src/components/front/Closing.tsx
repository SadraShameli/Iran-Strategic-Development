import { useTranslations } from 'next-intl';
import { Children, type ReactNode } from 'react';

import type { PlanPresence } from '~/components/front/WhenPlanned';

import { FrontFooter } from '~/components/front/FrontFooter';
import { tieLastWords } from '~/lib/front/tieLastWords';

export function Closing({ hasPlan }: Readonly<{ hasPlan?: PlanPresence }>) {
    const t = useTranslations('front.closing');
    const quote = t.rich('quote', { mark: phrase });
    return (
        <div
            className="relative z-1 grid min-h-svh grid-rows-[1fr_auto]"
            data-story="closing"
        >
            <aside className="m-auto">
                <blockquote className="front-gutter front-quote max-w-[22em] py-[1.2em] text-center text-[min(6.5vw,1.8rem)] leading-relaxed font-medium text-balance text-muted-foreground sm:text-[clamp(1.8rem,4.2vw,3.9rem)]">
                    {Children.map(quote, (part) =>
                        typeof part === 'string' ? tieLastWords(part) : part,
                    )}
                </blockquote>
            </aside>
            <FrontFooter hasPlan={hasPlan} hasStory />
        </div>
    );
}

function phrase(chunks: ReactNode) {
    return (
        <strong className="font-medium text-foreground sm:inline-block">
            {chunks}
        </strong>
    );
}

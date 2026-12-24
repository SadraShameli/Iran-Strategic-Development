import { useTranslations } from 'next-intl';

import { FrontFooter } from '~/components/front/FrontFooter';
import { MARKS } from '~/components/front/marks';

export function Closing() {
    const t = useTranslations('front.closing');
    return (
        <div
            className="relative z-1 grid min-h-svh grid-rows-[1fr_auto]"
            data-story="closing"
        >
            <aside className="m-auto">
                <blockquote className="front-gutter front-quote max-w-[17em] py-[1.2em] text-center text-[clamp(1.8rem,4.2vw,3.9rem)] leading-relaxed font-medium text-balance text-muted-foreground">
                    {t.rich('quote', MARKS)}
                </blockquote>
            </aside>
            <FrontFooter />
        </div>
    );
}

import type { ReactNode } from 'react';

import { cn } from 'cn';

import type { PlanPresence } from '~/components/front/WhenPlanned';

import { FrontFooter } from '~/components/front/FrontFooter';
import { FrontHeader } from '~/components/front/FrontHeader';

export function PublicPage({
    aside,
    asideClassName,
    children,
    contentId,
    footerClassName,
    hasPlan,
}: Readonly<{
    aside: ReactNode;
    asideClassName?: string;
    children: ReactNode;
    contentId: string;
    footerClassName?: string;
    hasPlan?: PlanPresence;
}>) {
    return (
        <div className="relative z-1 grid min-h-svh grid-rows-[1fr_auto]">
            <FrontHeader contentId={contentId} hasPlan={hasPlan} />
            <main
                className="grid pt-16 outline-none lg:grid-cols-2"
                id={contentId}
                tabIndex={-1}
            >
                <div className="front-gutter bg-background py-12 lg:py-16 short:py-8">
                    {children}
                </div>
                <div
                    className={cn(
                        'front-gutter py-12 lg:border-s lg:py-16',
                        asideClassName,
                    )}
                >
                    {aside}
                </div>
            </main>
            <FrontFooter className={footerClassName} hasPlan={hasPlan} />
        </div>
    );
}

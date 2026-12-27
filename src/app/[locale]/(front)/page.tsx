import type { Metadata } from 'next';

import { getLocale } from 'next-intl/server';
import { Suspense } from 'react';

import type { FrontPlan } from '~/lib/front/frontPlan';

import { Claim } from '~/components/front/Claim';
import { Closing } from '~/components/front/Closing';
import { Cycles } from '~/components/front/Cycles';
import { FrontHeader } from '~/components/front/FrontHeader';
import { Hero } from '~/components/front/Hero';
import { Horizons } from '~/components/front/Horizons';
import { Lands, StudiedLands } from '~/components/front/Lands';
import { Numbers } from '~/components/front/Numbers';
import { PlanParts } from '~/components/front/PlanParts';
import { Evening, School } from '~/components/front/School';
import { FrontSection } from '~/components/front/sections';
import { StoryCanvas } from '~/components/front/StoryCanvas';
import { shownPlan } from '~/lib/front/frontPlan';
import { pageAlternates } from '~/server/front/pageAlternates';
import { hasRequestedPlan, requestedPlan } from '~/server/front/requestedPlan';

const CONTENT_ID = 'content';

export const ensureStatic = 'prefetch';

type Planned = Readonly<{ plan: Promise<FrontPlan | null> }>;

export default function FrontPage() {
    const plan = requestedPlan();
    const hasPlan = hasRequestedPlan();
    return (
        <>
            <Suspense>
                <PlannedCanvas plan={plan} />
            </Suspense>
            <FrontHeader contentId={CONTENT_ID} hasPlan={hasPlan} hasStory />
            <main
                className="relative z-1 outline-none"
                id={CONTENT_ID}
                tabIndex={-1}
            >
                <Hero hasPlan={hasPlan} />
                <section
                    className="scroll-mt-[calc(-158vh-4rem)]"
                    data-story="section"
                    id={FrontSection.Problem}
                >
                    <Claim />
                    <Cycles />
                </section>
                <section data-story="section" id={FrontSection.School}>
                    <School />
                    <Evening />
                </section>
                <section data-story="section" id={FrontSection.Lands}>
                    <Lands>
                        <Suspense>
                            <PlannedLands plan={plan} />
                        </Suspense>
                    </Lands>
                </section>
                <Suspense fallback={<section id={FrontSection.Plan} />}>
                    <PlanSection plan={plan} />
                </Suspense>
                <section data-story="section" id={FrontSection.Horizons}>
                    <Horizons />
                </section>
            </main>
            <Closing />
        </>
    );
}

export async function generateMetadata(): Promise<Metadata> {
    return { alternates: await pageAlternates('/') };
}

async function PlannedCanvas({ plan }: Planned) {
    const known = await plan;
    return <StoryCanvas layers={known?.parts.length} />;
}

async function PlannedLands({ plan }: Planned) {
    const known = await plan;
    return <StudiedLands studied={known?.countries ?? 0} />;
}

async function PlanSection({ plan }: Planned) {
    const [known, locale] = await Promise.all([plan, getLocale()]);
    if (known === null) return null;
    return (
        <section data-story="section" id={FrontSection.Plan}>
            <Numbers plan={known} />
            <PlanParts plan={shownPlan(known, locale)} />
        </section>
    );
}

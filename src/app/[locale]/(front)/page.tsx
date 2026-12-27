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
import { PageTexts } from '~/components/i18n/PageTexts';
import { shownPlan } from '~/lib/front/frontPlan';
import { pageAlternates } from '~/server/front/pageAlternates';
import { hasRequestedPlan, requestedPlan } from '~/server/front/requestedPlan';

const CONTENT_ID = 'content';
const SOME_COUNTRIES = 100;

export const ensureStatic = 'prefetch';

type Planned = Readonly<{ plan: Promise<FrontPlan | null> }>;

export default function FrontPage() {
    const plan = requestedPlan();
    const hasPlan = hasRequestedPlan();
    return (
        <PageTexts page="front">
            <StoryCanvas layers={layersOf(plan)} />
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
                        <Suspense
                            fallback={
                                <div aria-hidden className="invisible">
                                    <StudiedLands studied={SOME_COUNTRIES} />
                                </div>
                            }
                        >
                            <PlannedLands plan={plan} />
                        </Suspense>
                    </Lands>
                </section>
                <Suspense
                    fallback={
                        <section
                            className="front-plan-room"
                            id={FrontSection.Plan}
                        />
                    }
                >
                    <PlanSection plan={plan} />
                </Suspense>
                <section data-story="section" id={FrontSection.Horizons}>
                    <Horizons />
                </section>
            </main>
            <Closing hasPlan={hasPlan} />
        </PageTexts>
    );
}

export async function generateMetadata(): Promise<Metadata> {
    return { alternates: await pageAlternates('/') };
}

async function layersOf(
    plan: Promise<FrontPlan | null>,
): Promise<number | undefined> {
    const known = await plan;
    return known?.parts.length;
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

import type { Metadata } from 'next';

import { getLocale } from 'next-intl/server';
import { connection } from 'next/server';

import { Claim } from '~/components/front/Claim';
import { Closing } from '~/components/front/Closing';
import { Cycles } from '~/components/front/Cycles';
import { FrontHeader } from '~/components/front/FrontHeader';
import { Hero } from '~/components/front/Hero';
import { Horizons } from '~/components/front/Horizons';
import { Lands } from '~/components/front/Lands';
import { Numbers } from '~/components/front/Numbers';
import { PlanParts } from '~/components/front/PlanParts';
import { Evening, School } from '~/components/front/School';
import { FrontSection } from '~/components/front/sections';
import { StoryCanvas } from '~/components/front/StoryCanvas';
import { shownPlan } from '~/lib/front/frontPlan';
import { pageAlternates } from '~/server/front/pageAlternates';
import { readFrontPlan } from '~/server/front/readFrontPlan';

const CONTENT_ID = 'content';

export default async function FrontPage() {
    await connection();
    const [plan, locale] = await Promise.all([readFrontPlan(), getLocale()]);
    const hasPlan = plan !== null;
    return (
        <>
            <StoryCanvas layers={plan?.parts.length} />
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
                    <Lands studied={plan?.countries} />
                </section>
                {hasPlan ? (
                    <section data-story="section" id={FrontSection.Plan}>
                        <Numbers plan={plan} />
                        <PlanParts plan={shownPlan(plan, locale)} />
                    </section>
                ) : null}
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

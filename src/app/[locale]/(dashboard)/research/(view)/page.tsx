import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { openDocumentName } from '~/app/[locale]/(dashboard)/openNames';
import { FreshVisit } from '~/components/dashboard/FreshVisit';
import { OpeningResearch } from '~/components/research/OpeningResearch';
import { ResearchView } from '~/components/research/ResearchView';
import { tabTitle } from '~/lib/site/tabTitle';
import { requireMember } from '~/server/access/requireMember';

export async function generateMetadata({
    searchParams,
}: PageProps<'/[locale]/research'>): Promise<Metadata> {
    const [t, name] = await Promise.all([
        getTranslations('research'),
        openDocumentName(searchParams),
    ]);
    return { title: tabTitle(name, t('title')) };
}

export default async function ResearchPage() {
    await requireMember();
    return (
        <Suspense fallback={<OpeningResearch />}>
            <FreshVisit>
                <ResearchView />
            </FreshVisit>
        </Suspense>
    );
}

import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { ResearchView } from '~/components/research/ResearchView';
import { requireMember } from '~/server/access/requireMember';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('research');
    return { title: t('title') };
}

export default async function ResearchPage() {
    await requireMember();
    return (
        <Suspense>
            <ResearchView />
        </Suspense>
    );
}

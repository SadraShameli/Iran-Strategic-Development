import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { KeptVisit } from '~/components/dashboard/KeptVisit';
import { OverviewView } from '~/components/overview/OverviewView';
import { requireMember } from '~/server/access/requireMember';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('overview');
    return { title: t('title') };
}

export default async function OverviewPage() {
    await requireMember();
    return (
        <KeptVisit>
            <OverviewView />
        </KeptVisit>
    );
}

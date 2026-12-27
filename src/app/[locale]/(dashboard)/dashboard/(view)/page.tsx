import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { FreshVisit } from '~/components/dashboard/FreshVisit';
import { OverviewView } from '~/components/overview/OverviewView';
import { requireMember } from '~/server/access/requireMember';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('overview');
    return { title: t('title') };
}

export default async function OverviewPage() {
    await requireMember();
    return (
        <FreshVisit>
            <OverviewView />
        </FreshVisit>
    );
}

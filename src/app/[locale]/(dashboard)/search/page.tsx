import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { SearchView } from '~/components/search/SearchView';
import { requireMember } from '~/server/access/requireMember';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('search');
    return { title: t('title') };
}

export default async function SearchPage() {
    await requireMember();
    return (
        <Suspense>
            <SearchView />
        </Suspense>
    );
}

import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { searchedWord } from '~/app/[locale]/(dashboard)/openNames';
import { FreshVisit } from '~/components/dashboard/FreshVisit';
import { OpeningSearch } from '~/components/search/OpeningSearch';
import { SearchView } from '~/components/search/SearchView';
import { tabTitle } from '~/lib/site/tabTitle';
import { requireMember } from '~/server/access/requireMember';

export async function generateMetadata({
    searchParams,
}: PageProps<'/[locale]/search'>): Promise<Metadata> {
    const [t, name] = await Promise.all([
        getTranslations('search'),
        searchedWord(searchParams),
    ]);
    return { title: tabTitle(name, t('title')) };
}

export default async function SearchPage() {
    await requireMember();
    return (
        <Suspense fallback={<OpeningSearch />}>
            <FreshVisit>
                <SearchView />
            </FreshVisit>
        </Suspense>
    );
}

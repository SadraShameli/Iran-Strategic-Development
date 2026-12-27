import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { openChapterName } from '~/app/[locale]/(dashboard)/openNames';
import { BookView } from '~/components/book/BookView';
import { OpeningBook } from '~/components/book/OpeningBook';
import { FreshVisit } from '~/components/dashboard/FreshVisit';
import { tabTitle } from '~/lib/site/tabTitle';
import { requireMember } from '~/server/access/requireMember';

export default async function BookPage() {
    await requireMember();
    return (
        <Suspense fallback={<OpeningBook />}>
            <FreshVisit>
                <BookView />
            </FreshVisit>
        </Suspense>
    );
}

export async function generateMetadata({
    searchParams,
}: PageProps<'/[locale]/book'>): Promise<Metadata> {
    const [t, name] = await Promise.all([
        getTranslations('book'),
        openChapterName(searchParams),
    ]);
    return { title: tabTitle(name, t('title')) };
}

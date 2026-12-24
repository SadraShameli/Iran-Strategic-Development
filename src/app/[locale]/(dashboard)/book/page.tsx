import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { BookView } from '~/components/book/BookView';
import { requireMember } from '~/server/access/requireMember';

export default async function BookPage() {
    await requireMember();
    return (
        <Suspense>
            <BookView />
        </Suspense>
    );
}

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('book');
    return { title: t('title') };
}

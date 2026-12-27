import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { openFileName } from '~/app/[locale]/(dashboard)/openNames';
import { FreshVisit } from '~/components/dashboard/FreshVisit';
import { EditorView } from '~/components/editor/EditorView';
import { OpeningEdit } from '~/components/editor/OpeningEdit';
import { tabTitle } from '~/lib/site/tabTitle';
import { requireMember } from '~/server/access/requireMember';

export default async function EditPage() {
    await requireMember();
    return (
        <Suspense fallback={<OpeningEdit />}>
            <FreshVisit>
                <EditorView />
            </FreshVisit>
        </Suspense>
    );
}

export async function generateMetadata({
    searchParams,
}: PageProps<'/[locale]/edit'>): Promise<Metadata> {
    const t = await getTranslations('editor');
    const name = await openFileName(searchParams, t('picker.manifest'));
    return { title: tabTitle(name, t('title')) };
}

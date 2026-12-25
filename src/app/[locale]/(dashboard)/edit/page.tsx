import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { openFileName } from '~/app/[locale]/(dashboard)/openNames';
import { EditorView } from '~/components/editor/EditorView';
import {
    OpeningEditor,
    OpeningPicker,
} from '~/components/editor/OpeningEditor';
import { tabTitle } from '~/lib/site/tabTitle';
import { requireMember } from '~/server/access/requireMember';

export default async function EditPage({
    searchParams,
}: PageProps<'/[locale]/edit'>) {
    const [params] = await Promise.all([searchParams, requireMember()]);
    return (
        <Suspense
            fallback={
                params.file === undefined ? (
                    <OpeningPicker />
                ) : (
                    <OpeningEditor />
                )
            }
        >
            <EditorView />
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

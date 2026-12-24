import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { EditorView } from '~/components/editor/EditorView';
import { requireMember } from '~/server/access/requireMember';

export default async function EditPage() {
    await requireMember();
    return (
        <Suspense>
            <EditorView />
        </Suspense>
    );
}

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('editor');
    return { title: t('title') };
}

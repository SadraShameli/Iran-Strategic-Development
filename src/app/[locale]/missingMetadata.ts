import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

export async function missingMetadata(): Promise<Metadata> {
    const t = await getTranslations('common.problem');
    return { title: t('missingTitle') };
}

'use client';

import { useTranslations } from 'next-intl';

import { ProblemPage } from '~/components/ProblemPage';
import { Button } from '~/components/ui/button';

export default function BrokenPage({ reset }: Readonly<{ reset: () => void }>) {
    const t = useTranslations('common.problem');
    return (
        <ProblemPage
            action={<Button onClick={reset}>{t('retry')}</Button>}
            hint={t('errorHint')}
            title={t('errorTitle')}
        />
    );
}

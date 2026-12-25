'use client';

import { useTranslations } from 'next-intl';

import { PublicProblem } from '~/components/front/PublicProblem';
import { useTabTitle } from '~/hooks/useTabTitle';

export default function BrokenPage({ retry }: Readonly<{ retry: () => void }>) {
    const t = useTranslations('common.problem');
    useTabTitle(t('errorTitle'));
    return (
        <PublicProblem
            hint={t('errorHint')}
            onRetry={retry}
            title={t('errorTitle')}
        />
    );
}

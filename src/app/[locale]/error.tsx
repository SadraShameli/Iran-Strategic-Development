'use client';

import { useTranslations } from 'next-intl';

import { PublicProblem } from '~/components/front/PublicProblem';
import { type PageError, useErrorNumber } from '~/hooks/useErrorNumber';
import { useTabTitle } from '~/hooks/useTabTitle';

export default function BrokenPage({
    error,
    retry,
}: Readonly<{ error: PageError; retry: () => void }>) {
    const t = useTranslations('common.problem');
    const number = useErrorNumber(error);
    useTabTitle(t('errorTitle'));
    return (
        <PublicProblem
            hint={t('errorHint')}
            number={number}
            onRetry={retry}
            title={t('errorTitle')}
        />
    );
}

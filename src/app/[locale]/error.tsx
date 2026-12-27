'use client';

import { useTranslations } from 'next-intl';

import { PublicProblem } from '~/components/front/PublicProblem';
import { type PageError, useErrorNumber } from '~/hooks/useErrorNumber';
import { useRetry } from '~/hooks/useRetry';
import { useTabTitle } from '~/hooks/useTabTitle';

export default function BrokenPage({
    error,
    retry,
}: Readonly<{ error: PageError; retry: () => void }>) {
    const t = useTranslations('common.problem');
    const number = useErrorNumber(error);
    const { isRetrying, isWaiting, tryAgain } = useRetry(retry);
    useTabTitle(t('errorTitle'));
    return (
        <PublicProblem
            hint={t(isWaiting ? 'offline' : 'errorHint')}
            isRetrying={isRetrying}
            number={number}
            onRetry={tryAgain}
            title={t('errorTitle')}
        />
    );
}

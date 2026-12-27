'use client';

import { CircleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { WorkspaceProblem } from '~/components/dashboard/WorkspaceProblem';
import { type PageError, useErrorNumber } from '~/hooks/useErrorNumber';
import { useRetry } from '~/hooks/useRetry';
import { useTabTitle } from '~/hooks/useTabTitle';

export default function BrokenWorkspacePage({
    error,
    retry,
}: Readonly<{ error: PageError; retry: () => void }>) {
    const t = useTranslations('common.problem');
    const number = useErrorNumber(error);
    const { isWaiting, tryAgain } = useRetry(retry);
    useTabTitle(t('errorTitle'));
    return (
        <WorkspaceProblem
            hint={t(isWaiting ? 'offline' : 'errorHint')}
            icon={CircleAlertIcon}
            number={number}
            onRetry={tryAgain}
            title={t('errorTitle')}
        />
    );
}

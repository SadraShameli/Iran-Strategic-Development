'use client';

import { CircleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { WorkspaceProblem } from '~/components/dashboard/WorkspaceProblem';
import { type PageError, useErrorNumber } from '~/hooks/useErrorNumber';
import { useTabTitle } from '~/hooks/useTabTitle';

export default function BrokenWorkspacePage({
    error,
    retry,
}: Readonly<{ error: PageError; retry: () => void }>) {
    const t = useTranslations('common.problem');
    const number = useErrorNumber(error);
    useTabTitle(t('errorTitle'));
    return (
        <WorkspaceProblem
            hint={t('errorHint')}
            icon={CircleAlertIcon}
            number={number}
            onRetry={retry}
            title={t('errorTitle')}
        />
    );
}

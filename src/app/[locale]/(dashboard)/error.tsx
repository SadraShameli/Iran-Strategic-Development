'use client';

import { CircleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { WorkspaceProblem } from '~/components/dashboard/WorkspaceProblem';
import { useTabTitle } from '~/hooks/useTabTitle';

export default function BrokenWorkspacePage({
    retry,
}: Readonly<{ retry: () => void }>) {
    const t = useTranslations('common.problem');
    useTabTitle(t('errorTitle'));
    return (
        <WorkspaceProblem
            hint={t('errorHint')}
            icon={CircleAlertIcon}
            onRetry={retry}
            title={t('errorTitle')}
        />
    );
}

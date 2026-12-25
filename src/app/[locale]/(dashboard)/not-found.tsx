'use client';

import { FileQuestionIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { WorkspaceProblem } from '~/components/dashboard/WorkspaceProblem';

export default function MissingWorkspacePage() {
    const t = useTranslations('common.problem');
    return (
        <WorkspaceProblem
            hint={t('missingHint')}
            icon={FileQuestionIcon}
            title={t('missingTitle')}
        />
    );
}

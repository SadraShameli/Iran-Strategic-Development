'use client';

import { FileWarningIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { RequestFailure } from '~/lib/request/requestFailure';

import { FailedLoad } from '~/components/failure/FailedLoad';
import { StateMessage } from '~/components/state/StateMessage';

export function NoPdfYet() {
    const t = useTranslations('book.viewer');
    return (
        <StateMessage
            className="absolute inset-0"
            description={t('notCompiledHint')}
            icon={<FileWarningIcon />}
            title={t('notCompiled')}
        />
    );
}

export function PdfFailed({
    failure,
    onRetry,
}: Readonly<{ failure: null | RequestFailure; onRetry: () => void }>) {
    const t = useTranslations('book.viewer');
    return (
        <FailedLoad
            className="absolute inset-0 bg-background"
            failure={failure}
            onRetry={onRetry}
            title={t('failed')}
        />
    );
}

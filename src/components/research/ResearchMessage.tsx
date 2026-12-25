'use client';

import type { ReactNode } from 'react';

import { FolderOpenIcon, TriangleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { FailedLoad } from '~/components/failure/FailedLoad';
import { StateMessage } from '~/components/state/StateMessage';
import { useEndedLogin } from '~/hooks/useEndedLogin';
import { FailureKind, type RequestFailure } from '~/lib/request/requestFailure';

export function MissingArchive() {
    const t = useTranslations('research.archive');
    return (
        <ResearchMessage
            description={t('missingHint')}
            icon={<FolderOpenIcon />}
            title={t('missing')}
        />
    );
}

export function ResearchFailure({
    action,
    failure,
    onRetry,
    title,
}: Readonly<{
    action?: ReactNode;
    failure: RequestFailure;
    onRetry: () => void;
    title: string;
}>) {
    const { isToldByTheBar } = useEndedLogin(
        failure.kind === FailureKind.SignedOut,
        onRetry,
    );
    if (isToldByTheBar) {
        return (
            <ResearchMessage
                action={action}
                icon={<TriangleAlertIcon />}
                title={title}
            />
        );
    }
    return (
        <FailedLoad
            action={action}
            failure={failure}
            onRetry={onRetry}
            title={title}
        />
    );
}

export function ResearchMessage({
    action,
    description,
    icon,
    title,
}: Readonly<{
    action?: ReactNode;
    description?: ReactNode;
    icon: ReactNode;
    title: string;
}>) {
    return (
        <StateMessage
            action={action}
            description={description}
            icon={icon}
            title={title}
        />
    );
}

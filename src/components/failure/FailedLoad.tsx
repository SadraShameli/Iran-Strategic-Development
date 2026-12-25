'use client';

import type { ReactNode } from 'react';

import { RefreshCwIcon, TriangleAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { FailureMessage } from '~/components/failure/FailureMessage';
import { StateMessage } from '~/components/state/StateMessage';
import { Button } from '~/components/ui/button';
import { FailureKind, type RequestFailure } from '~/lib/request/requestFailure';

export interface FailedLoadProps {
    readonly action?: ReactNode;
    readonly children?: ReactNode;
    readonly className?: string;
    readonly failure: null | RequestFailure;
    readonly onRetry: () => void;
    readonly title?: string;
}

export function FailedLoad({
    action,
    children,
    className,
    failure,
    onRetry,
    title,
}: FailedLoadProps) {
    const t = useTranslations('common');
    return (
        <StateMessage
            action={
                <>
                    <Button onClick={onRetry} variant="outline">
                        <RefreshCwIcon />
                        {t('problem.retry')}
                    </Button>
                    {action}
                </>
            }
            className={className}
            data-slot={
                failure?.kind === FailureKind.SignedOut
                    ? 'ended-login'
                    : 'failed-load'
            }
            description={
                failure ? <FailureMessage failure={failure} /> : undefined
            }
            icon={<TriangleAlertIcon />}
            role="alert"
            title={title ?? t('failure.notLoaded')}
        >
            {children}
        </StateMessage>
    );
}

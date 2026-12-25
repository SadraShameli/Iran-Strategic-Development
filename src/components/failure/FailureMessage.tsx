'use client';

import { useTranslations } from 'next-intl';

import { EndedLogin } from '~/components/access/EndedLogin';
import { FailureDetails } from '~/components/failure/FailureDetails';
import {
    FailureKind,
    failureText,
    type RequestFailure,
} from '~/lib/request/requestFailure';

export function FailureMessage({
    failure,
}: Readonly<{ failure: RequestFailure }>) {
    const t = useTranslations('common.failure');
    if (failure.kind === FailureKind.SignedOut) return <EndedLogin />;
    return (
        <>
            {failureText(failure, t)}
            {failure.kind === FailureKind.Offline ? null : (
                <FailureDetails detail={failure.detail} label={t('details')} />
            )}
        </>
    );
}

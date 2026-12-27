'use client';

import { useTranslations } from 'next-intl';

import { EndedLogin } from '~/components/access/EndedLogin';
import { FailureDetails } from '~/components/failure/FailureDetails';
import {
    FailureKind,
    failureText,
    hasDetails,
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
            {hasDetails(failure) ? (
                <FailureDetails detail={failure.detail} label={t('details')} />
            ) : null}
        </>
    );
}

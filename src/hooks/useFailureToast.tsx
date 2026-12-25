'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { openLogin } from '~/components/access/openLogin';
import { FailureDetails } from '~/components/failure/FailureDetails';
import { toast } from '~/components/ui/toast';
import {
    FailureKind,
    failureOf,
    failureText,
} from '~/lib/request/requestFailure';

export function useFailureToast(): (error: unknown) => void {
    const t = useTranslations('common.failure');
    const access = useTranslations('access');
    return useCallback(
        (error) => {
            const failure = failureOf(error);
            const isSignedOut = failure.kind === FailureKind.SignedOut;
            const hasDetails =
                !isSignedOut && failure.kind !== FailureKind.Offline;
            toast.error(failureText(failure, t), {
                description: (
                    <>
                        {t('textsSafe')}
                        {hasDetails ? (
                            <FailureDetails
                                detail={failure.detail}
                                label={t('details')}
                            />
                        ) : null}
                    </>
                ),
                ...(isSignedOut && {
                    action: { label: access('title'), onClick: openLogin },
                }),
            });
        },
        [access, t],
    );
}

'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { toast } from 'sonner';

import { openLogin } from '~/components/access/openLogin';
import {
    FailureKind,
    failureOf,
    failureText,
} from '~/components/editor/requestFailure';

export function useFailureToast(): (error: unknown) => void {
    const t = useTranslations('editor');
    const access = useTranslations('access');
    return useCallback(
        (error) => {
            const failure = failureOf(error);
            const message = failureText(failure, t);
            if (failure.kind === FailureKind.SignedOut) {
                toast.error(message, {
                    action: { label: access('title'), onClick: openLogin },
                });
            } else {
                toast.error(message);
            }
        },
        [access, t],
    );
}

'use client';

import { useTranslations } from 'next-intl';

import { EndedLogin } from '~/components/access/EndedLogin';
import {
    FailureKind,
    failureText,
    type RequestFailure,
} from '~/components/editor/requestFailure';

export function FailureMessage({
    failure,
}: Readonly<{ failure: RequestFailure }>) {
    const t = useTranslations('editor');
    return failure.kind === FailureKind.SignedOut ? (
        <EndedLogin />
    ) : (
        failureText(failure, t)
    );
}

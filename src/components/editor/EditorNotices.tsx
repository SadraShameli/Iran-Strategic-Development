'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { LoginLink } from '~/components/access/LoginLink';
import {
    SaveState,
    type SessionState,
} from '~/components/editor/EditorSession';
import { FailureMessage } from '~/components/failure/FailureMessage';

export interface EditorNoticesProps {
    readonly isForOther: boolean;
    readonly state: Pick<
        SessionState,
        'error' | 'isDirty' | 'isKept' | 'isSignedOut' | 'save'
    >;
}

export function EditorNotices({ isForOther, state }: EditorNoticesProps) {
    const t = useTranslations('editor');
    const { error, isDirty, isKept, isSignedOut, save } = state;
    return (
        <>
            {isForOther ? (
                <Notice>{t('file.otherMember')}</Notice>
            ) : isSignedOut ? (
                <Notice slotName="ended-login">
                    {t('file.signedOut')} <LoginLink />
                </Notice>
            ) : error && save === SaveState.Failed ? (
                <Notice>
                    {t('file.notSaved')} <FailureMessage failure={error} />
                </Notice>
            ) : null}
            {isDirty && !isKept ? <Notice>{t('file.notKept')}</Notice> : null}
        </>
    );
}

function Notice({
    children,
    slotName,
}: Readonly<{ children: ReactNode; slotName?: string }>) {
    return (
        <p
            className="border-b bg-destructive/10 px-4 py-2 text-sm text-destructive"
            data-slot={slotName}
            role="alert"
        >
            {children}
        </p>
    );
}

'use client';

import type { ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import { LoginLink } from '~/components/access/LoginLink';
import {
    SaveState,
    type SessionState,
} from '~/components/editor/EditorSession';
import { failureText } from '~/components/editor/requestFailure';

export interface EditorNoticesProps {
    readonly state: Pick<
        SessionState,
        'error' | 'isDirty' | 'isKept' | 'isSignedOut' | 'save'
    >;
}

export function EditorNotices({ state }: EditorNoticesProps) {
    const t = useTranslations('editor');
    const { error, isDirty, isKept, isSignedOut, save } = state;
    return (
        <>
            {isSignedOut ? (
                <Notice>
                    {t('file.signedOut')} <LoginLink />
                </Notice>
            ) : error && save === SaveState.Failed ? (
                <Notice>
                    {t('file.notSaved', { reason: failureText(error, t) })}
                </Notice>
            ) : null}
            {isDirty && !isKept ? <Notice>{t('file.notKept')}</Notice> : null}
        </>
    );
}

function Notice({ children }: Readonly<{ children: ReactNode }>) {
    return (
        <p
            className="border-b bg-destructive/10 px-4 py-2 text-sm text-destructive"
            role="alert"
        >
            {children}
        </p>
    );
}

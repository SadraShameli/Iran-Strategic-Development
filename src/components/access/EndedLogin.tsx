'use client';

import { useTranslations } from 'next-intl';

import { LoginLink } from '~/components/access/LoginLink';

export function EndedLogin() {
    const t = useTranslations('editor.failure');
    return (
        <>
            {t('signedOut')} <LoginLink />
        </>
    );
}

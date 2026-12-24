'use client';

import { useTranslations } from 'next-intl';

import { LOGIN_PATH } from '~/lib/access/privateRoutes';
import { Link } from '~/lib/i18n/navigation';

export function LoginLink() {
    const t = useTranslations('access');
    return (
        <Link
            className="font-medium whitespace-nowrap underline underline-offset-4"
            href={LOGIN_PATH}
            target="_blank"
        >
            {t('again')}
        </Link>
    );
}

'use client';

import { useTranslations } from 'next-intl';

import { routeTitle } from '~/components/dashboard/navigation';
import { useTabTitle } from '~/hooks/useTabTitle';
import { usePathname } from '~/lib/i18n/navigation';
import { tabTitle } from '~/lib/site/tabTitle';

export function TabTitle({ name }: Readonly<{ name: null | string }>) {
    const t = useTranslations('dashboard');
    const pathname = usePathname();
    const page = t(routeTitle(pathname));
    useTabTitle(tabTitle(name, page));

    return null;
}

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { withSiteName } from '~/lib/site/tabTitle';

export function useTabTitle(page: string): void {
    const site = useTranslations('common.site');
    const title = withSiteName(page, site('name'));

    useEffect(() => {
        const before = document.title;
        document.title = title;
        return () => {
            if (document.title === title) document.title = before;
        };
    }, [title]);
}

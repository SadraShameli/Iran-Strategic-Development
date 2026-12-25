import { useTranslations } from 'next-intl';

import { LogoDrawing } from '~/components/brand/Logo';

export function Wordmark() {
    const t = useTranslations('common.site');
    return (
        <span className="flex min-w-0 items-center gap-1.5">
            <LogoDrawing className="front-logo-brief -ms-1 size-9.5" />
            <span className="grid min-w-0 leading-snug max-sm:h-8 max-sm:overflow-clip">
                <span className="font-semibold text-balance max-sm:text-xs/4 sm:truncate lg:max-xl:text-[0.8rem]">
                    {t('name')}
                </span>
                <span className="truncate text-xs text-muted-foreground max-sm:text-[0.7rem]/4">
                    {t('reform')}
                </span>
            </span>
        </span>
    );
}

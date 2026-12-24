import { useTranslations } from 'next-intl';

import { LogoDrawing } from '~/components/brand/Logo';

export function Wordmark() {
    const t = useTranslations('common.site');
    return (
        <span className="flex min-w-0 items-center gap-1.5">
            <LogoDrawing className="front-logo-brief -ms-1 size-9.5" />
            <span className="grid min-w-0 leading-snug">
                <span className="font-semibold max-sm:text-xs/tight sm:truncate">
                    {t('nameLead')}
                </span>
                <span className="truncate text-xs text-muted-foreground max-sm:text-[0.7rem]">
                    {t('nameRest')}
                </span>
            </span>
        </span>
    );
}

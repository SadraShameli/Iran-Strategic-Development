'use client';

import { LanguagesIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { directionOf, isLocale, localeName, LOCALES } from '~/lib/i18n/Locale';
import { switchLanguage } from '~/lib/i18n/switchLanguage';

export function LanguageMenu() {
    const locale = useLocale();
    const t = useTranslations('common');
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    aria-label={t('language')}
                    className="size-8"
                    size="icon"
                    variant="ghost"
                >
                    <LanguagesIcon />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                    onValueChange={(next) => {
                        if (isLocale(next)) switchLanguage(locale, next);
                    }}
                    value={locale}
                >
                    {LOCALES.map((option) => (
                        <DropdownMenuRadioItem key={option} value={option}>
                            <span dir={directionOf(option)} lang={option}>
                                {localeName(option)}
                            </span>
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

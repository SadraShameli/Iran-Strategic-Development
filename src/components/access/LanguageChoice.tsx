import { LanguagesIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
    AccountMenuChoice,
    AccountMenuOptions,
} from '~/components/access/AccountMenuChoice';
import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { directionOf, isLocale, localeName, LOCALES } from '~/lib/i18n/Locale';
import { useMove } from '~/lib/i18n/moving';
import { switchLanguage } from '~/lib/i18n/switchLanguage';

const OPTIONS = LOCALES.map((locale) => ({
    direction: directionOf(locale),
    label: localeName(locale),
    language: locale,
    value: locale,
}));

export function LanguageChoice() {
    return <AccountMenuChoice {...useLanguages()} icon={LanguagesIcon} />;
}

export function LanguageMenu({ className }: Readonly<{ className?: string }>) {
    const languages = useLanguages();
    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <Button className={className} size="sm" variant="ghost">
                    <LanguagesIcon />
                    <span className="sr-only">{`${languages.label} `}</span>
                    {localeName(languages.value)}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top">
                <AccountMenuOptions {...languages} />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function useLanguages() {
    const locale = useLocale();
    const move = useMove();
    const t = useTranslations('common');
    return {
        label: t('language'),
        onChoose: (next: string) => {
            if (isLocale(next)) move(() => switchLanguage(locale, next));
        },
        options: OPTIONS,
        value: locale,
    };
}

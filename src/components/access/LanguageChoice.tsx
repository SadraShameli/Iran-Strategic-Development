import { LanguagesIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { AccountMenuChoice } from '~/components/access/AccountMenuChoice';
import { directionOf, isLocale, localeName, LOCALES } from '~/lib/i18n/Locale';
import { switchLanguage } from '~/lib/i18n/switchLanguage';

const OPTIONS = LOCALES.map((locale) => ({
    direction: directionOf(locale),
    label: localeName(locale),
    language: locale,
    value: locale,
}));

export function LanguageChoice() {
    const locale = useLocale();
    const t = useTranslations('common');
    return (
        <AccountMenuChoice
            icon={LanguagesIcon}
            label={t('language')}
            onChoose={(next) => {
                if (isLocale(next)) switchLanguage(locale, next);
            }}
            options={OPTIONS}
            value={locale}
        />
    );
}

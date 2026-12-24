import { SunIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';

import { AccountMenuChoice } from '~/components/access/AccountMenuChoice';
import { SYSTEM_THEME, THEME_OPTIONS } from '~/components/access/themeOptions';

export function ThemeChoice() {
    const { setTheme, theme = SYSTEM_THEME } = useTheme();
    const names = useTranslations('common.theme');
    const t = useTranslations('access.menu');
    return (
        <AccountMenuChoice
            icon={
                THEME_OPTIONS.find(({ value }) => value === theme)?.icon ??
                SunIcon
            }
            isKeptOpen
            label={t('theme')}
            onChoose={setTheme}
            options={THEME_OPTIONS.map(({ icon, value }) => ({
                icon,
                label: names(value),
                value,
            }))}
            value={theme}
        />
    );
}

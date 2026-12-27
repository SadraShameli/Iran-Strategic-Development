import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';

import {
    AccountMenuChoice,
    AccountMenuOptions,
} from '~/components/access/AccountMenuChoice';
import { SYSTEM_THEME, THEME_OPTIONS } from '~/components/access/themeOptions';
import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useIsHydrated } from '~/hooks/useIsHydrated';

export function ThemeChoice() {
    const { current, ...themes } = useThemes();
    return <AccountMenuChoice {...themes} icon={current.icon} />;
}

export function ThemeMenu({ className }: Readonly<{ className?: string }>) {
    const { current, ...themes } = useThemes();
    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <Button className={className} size="sm" variant="ghost">
                    <current.icon />
                    <span className="sr-only">{`${themes.label} `}</span>
                    {current.label}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top">
                <AccountMenuOptions {...themes} />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function useThemes() {
    const { setTheme, theme = SYSTEM_THEME } = useTheme();
    const isHydrated = useIsHydrated();
    const names = useTranslations('common.theme');
    const t = useTranslations('access.menu');
    const shown = isHydrated ? theme : SYSTEM_THEME;
    const { icon, value } =
        THEME_OPTIONS.find((option) => option.value === shown) ??
        THEME_OPTIONS[2];
    return {
        current: { icon, label: names(value) },
        isKeptOpen: true,
        label: t('theme'),
        onChoose: setTheme,
        options: THEME_OPTIONS.map((option) => ({
            icon: option.icon,
            label: names(option.value),
            value: option.value,
        })),
        value,
    };
}

'use client';

import { MoonIcon, SunIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';

import { SYSTEM_THEME, THEME_OPTIONS } from '~/components/access/themeOptions';
import { Button } from '~/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';

export function ThemeToggle() {
    const { setTheme, theme } = useTheme();
    const t = useTranslations('common.theme');

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    aria-label={t('label')}
                    className="size-8"
                    size="icon"
                    variant="ghost"
                >
                    <SunIcon className="scale-100 rotate-0 transition-transform dark:scale-0 dark:-rotate-90" />
                    <MoonIcon className="absolute scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                    onValueChange={setTheme}
                    value={theme ?? SYSTEM_THEME}
                >
                    {THEME_OPTIONS.map(({ icon: Icon, value }) => (
                        <DropdownMenuRadioItem key={value} value={value}>
                            <Icon className="text-muted-foreground" />
                            {t(value)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

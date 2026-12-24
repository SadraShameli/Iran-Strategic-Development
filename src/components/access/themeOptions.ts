import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';

export const SYSTEM_THEME = 'system';

export const THEME_OPTIONS = [
    { icon: MoonIcon, value: 'dark' },
    { icon: SunIcon, value: 'light' },
    { icon: MonitorIcon, value: SYSTEM_THEME },
] as const;

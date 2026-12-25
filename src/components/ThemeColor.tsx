'use client';

import { useTheme } from 'next-themes';

import { useIsHydrated } from '~/hooks/useIsHydrated';

const DARK = '#000000';
const LIGHT = '#ffffff';

export function ThemeColor() {
    const { resolvedTheme } = useTheme();
    const isHydrated = useIsHydrated();
    return isHydrated ? (
        <meta
            content={resolvedTheme === 'dark' ? DARK : LIGHT}
            key="chosen"
            name="theme-color"
        />
    ) : (
        <>
            <meta
                content={DARK}
                key="dark"
                media="(prefers-color-scheme: dark)"
                name="theme-color"
            />
            <meta
                content={LIGHT}
                key="light"
                media="(prefers-color-scheme: light)"
                name="theme-color"
            />
        </>
    );
}

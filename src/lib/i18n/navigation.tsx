'use client';

import { useLocale } from 'next-intl';
import NextLink from 'next/link';
import {
    usePathname as useNextPathname,
    useRouter as useNextRouter,
} from 'next/navigation';
import { type ComponentProps, useMemo } from 'react';

import { localizedPath, splitLocale } from '~/lib/i18n/localePath';

type LinkProps = Omit<ComponentProps<typeof NextLink>, 'href'> & {
    readonly href: string;
};

type Router = ReturnType<typeof useNextRouter>;

export function Link({ href, ...props }: LinkProps) {
    return <NextLink href={localizedPath(href, useLocale())} {...props} />;
}

export function usePathname(): string {
    return splitLocale(useNextPathname()).pathname;
}

export function useRouter(): Pick<Router, 'push'> {
    const router = useNextRouter();
    const locale = useLocale();
    return useMemo(
        () => ({
            push: (href, options) => {
                router.push(localizedPath(href, locale), options);
            },
        }),
        [locale, router],
    );
}

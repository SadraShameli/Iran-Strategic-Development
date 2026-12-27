'use client';

import { useLocale } from 'next-intl';
import NextLink from 'next/link';
import {
    usePathname as useNextPathname,
    useRouter as useNextRouter,
} from 'next/navigation';
import { type ComponentProps, useMemo } from 'react';

import { localizedPath, splitLocale } from '~/lib/i18n/localePath';
import { useMove } from '~/lib/i18n/moving';

type LinkProps = Omit<
    ComponentProps<typeof NextLink>,
    'href' | 'onNavigate'
> & {
    readonly href: string;
    readonly onNavigate?:
        | ((event: { preventDefault: () => void }) => void)
        | undefined;
};

type Router = ReturnType<typeof useNextRouter>;

export function Link({
    href,
    onNavigate,
    replace = false,
    scroll,
    ...props
}: LinkProps) {
    const address = localizedPath(href, useLocale());
    const router = useNextRouter();
    const move = useMove();
    return (
        <NextLink
            {...props}
            href={address}
            onNavigate={(event) => {
                const isTaken = goesItsOwnWay(onNavigate);
                event.preventDefault();
                if (isTaken) return;
                move(() => {
                    const options = scroll === undefined ? {} : { scroll };
                    if (replace) router.replace(address, options);
                    else router.push(address, options);
                });
            }}
        />
    );
}

export function usePathname(): string {
    return splitLocale(useNextPathname()).pathname;
}

export function useRouter(): Pick<Router, 'push'> {
    const router = useNextRouter();
    const locale = useLocale();
    const move = useMove();
    return useMemo(
        () => ({
            push: (href, options) => {
                move(() => {
                    router.push(localizedPath(href, locale), options);
                });
            },
        }),
        [locale, move, router],
    );
}

function goesItsOwnWay(onNavigate: LinkProps['onNavigate']): boolean {
    let isTaken = false;
    onNavigate?.({
        preventDefault: () => {
            isTaken = true;
        },
    });
    return isTaken;
}

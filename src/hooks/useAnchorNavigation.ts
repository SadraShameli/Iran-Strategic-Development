'use client';

import { useCallback, useEffect, useRef, useTransition } from 'react';

import { useRouter } from '~/lib/i18n/navigation';

export type AnchorNavigation = (
    href: string,
) => (event: { readonly preventDefault: () => void }) => void;

export function useAnchorNavigation(): AnchorNavigation {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const target = useRef<null | string>(null);

    useEffect(() => {
        if (isPending || target.current === null) return;
        const anchor = target.current;
        target.current = null;
        globalThis.document.querySelector(`#${anchor}`)?.scrollIntoView();
    }, [isPending]);

    return useCallback(
        (href) => (event) => {
            event.preventDefault();
            target.current = CSS.escape(href.slice(href.indexOf('#') + 1));
            startTransition(() => {
                router.push(href, { scroll: false });
            });
        },
        [router],
    );
}

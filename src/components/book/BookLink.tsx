'use client';

import type { ComponentProps, MouseEvent } from 'react';

import type { ViewerTarget } from '~/components/book/viewer/types';

import { useViewerController } from '~/components/book/ViewerProvider';
import { Link } from '~/lib/i18n/navigation';

type BookLinkProps = Omit<ComponentProps<typeof Link>, 'href'> & {
    readonly destination: ViewerTarget;
    readonly href: string;
};

export function BookLink({
    destination,
    href,
    onClick,
    ...props
}: BookLinkProps) {
    const controller = useViewerController();
    return (
        <Link
            href={href}
            onClick={(event) => {
                onClick?.(event);
                if (
                    !controller ||
                    event.defaultPrevented ||
                    !isPlainClick(event)
                ) {
                    return;
                }
                event.preventDefault();
                controller.goTo(destination);
            }}
            {...props}
        />
    );
}

function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
    return (
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey
    );
}

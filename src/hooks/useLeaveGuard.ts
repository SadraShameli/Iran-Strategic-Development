'use client';

import { useRouter } from 'next/navigation';
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import { type Leave, LeaveOutcome, onLeaving } from '~/hooks/leaveQuestion';
import { parseEditRequest } from '~/lib/book/editing/editTargets';
import { useMove } from '~/lib/i18n/moving';

export interface LeaveGuard {
    readonly cancel: () => void;
    readonly confirm: () => void;
    readonly isAsking: boolean;
    readonly pendingHref: null | string;
}

export function useLeaveGuard(isDirty: boolean): LeaveGuard {
    const router = useRouter();
    const move = useMove();
    const leaving = useRef(false);
    const [pendingHref, setPendingHref] = useState<null | string>(null);
    const [pendingLeave, setPendingLeave] = useState<Leave | null>(null);

    const onClick = useEffectEvent((event: MouseEvent) => {
        if (
            !isDirty ||
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }
        const anchor =
            event.target instanceof Element
                ? event.target.closest<HTMLAnchorElement>('a[href]')
                : null;
        if (
            !anchor ||
            anchor.target === '_blank' ||
            anchor.hasAttribute('download')
        ) {
            return;
        }
        const here = globalThis.location;
        const url = new URL(anchor.href, here.href);
        const isSamePlace =
            url.pathname === here.pathname &&
            fileOf(url.search) === fileOf(here.search);
        if (isSamePlace || url.origin !== here.origin) return;
        event.preventDefault();
        event.stopPropagation();
        setPendingHref(`${url.pathname}${url.search}${url.hash}`);
    });

    const onBeforeUnload = useEffectEvent((event: BeforeUnloadEvent) => {
        if (isDirty && !leaving.current) event.preventDefault();
    });

    const isHoldingBack = useEffectEvent((leave: Leave) => {
        if (isDirty) setPendingLeave(() => leave);
        return isDirty;
    });

    useEffect(() => {
        const click = (event: MouseEvent) => {
            onClick(event);
        };
        const unload = (event: BeforeUnloadEvent) => {
            onBeforeUnload(event);
        };
        document.addEventListener('click', click, { capture: true });
        globalThis.addEventListener('beforeunload', unload);
        const stopAsking = onLeaving((leave) => isHoldingBack(leave));
        return () => {
            stopAsking();
            document.removeEventListener('click', click, true);
            globalThis.removeEventListener('beforeunload', unload);
        };
    }, []);

    const cancel = useCallback(() => {
        setPendingHref(null);
        setPendingLeave(null);
    }, []);

    const confirm = useCallback(() => {
        cancel();
        if (pendingHref !== null) {
            move(() => {
                router.push(pendingHref);
            });
        }
        if (pendingLeave === null) return;
        const leave = async () => {
            leaving.current = true;
            const outcome = await pendingLeave();
            leaving.current = outcome === LeaveOutcome.Left;
        };
        void leave();
    }, [cancel, move, pendingHref, pendingLeave, router]);

    return {
        cancel,
        confirm,
        isAsking: pendingHref !== null || pendingLeave !== null,
        pendingHref,
    };
}

function fileOf(search: string): null | string {
    return parseEditRequest(new URLSearchParams(search)).file;
}

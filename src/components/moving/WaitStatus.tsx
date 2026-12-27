'use client';

import { useTranslations } from 'next-intl';
import {
    useEffect,
    useEffectEvent,
    useState,
    useSyncExternalStore,
} from 'react';

import { waits } from '~/components/moving/waits';

const SAID_AFTER_MS = 700;

export function WaitStatus() {
    const t = useTranslations('common');
    const [said, setSaid] = useState<null | string>(null);
    const isWaiting = useSyncExternalStore(
        waits.subscribe,
        waits.hasAny,
        () => false,
    );
    const say = useEffectEvent(() => {
        setSaid(waits.said() ?? t('opening'));
    });
    useEffect(() => {
        if (!isWaiting) return;
        const timer = setTimeout(() => {
            say();
        }, SAID_AFTER_MS);
        return () => {
            clearTimeout(timer);
            setSaid(null);
        };
    }, [isWaiting]);
    return (
        <span aria-live="polite" className="sr-only" role="status">
            {said}
        </span>
    );
}

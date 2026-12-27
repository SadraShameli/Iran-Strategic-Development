'use client';

import { useEffect, useEffectEvent } from 'react';

import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { hasUnsavedWork } from '~/hooks/unsavedWork';
import { useSnapshot, useSnapshotClient } from '~/hooks/useSnapshot';
import { releaseSiteLeave, takeSiteLeave } from '~/lib/access/siteLeave';
import { usePathname } from '~/lib/i18n/navigation';
import { nameVisitor } from '~/lib/observability/browser-reports';
import { reloadPage } from '~/lib/request/reloadPage';

export function EndedLoginGuard({
    memberId,
}: Readonly<{ memberId: null | string }>): null {
    const client = useSnapshotClient();
    const { member, status } = useSnapshot();
    const pathname = usePathname();
    const isSomebodyElse =
        memberId !== null && member !== null && member !== memberId;
    const isEnded = status === SnapshotStatus.SignedOut || isSomebodyElse;

    useEffect(() => {
        if (isEnded) hidePrivatePage();
    }, [isEnded, pathname]);

    useEffect(() => {
        nameVisitor(isEnded ? null : memberId);
        return () => {
            nameVisitor(null);
        };
    }, [isEnded, memberId]);

    const checkNow = useEffectEvent(() => {
        if (isEnded) hidePrivatePage();
        void client.refresh();
    });

    const checkRestored = useEffectEvent((isRestored: boolean) => {
        if (!isRestored) return;
        releaseSiteLeave();
        if (isEnded) hidePrivatePage();
        void client.reload();
    });

    useEffect(() => {
        const onMove = () => {
            checkNow();
        };
        const onPageShow = ({ persisted }: PageTransitionEvent) => {
            checkRestored(persisted);
        };
        globalThis.addEventListener('focus', onMove);
        globalThis.addEventListener('pageshow', onPageShow);
        globalThis.addEventListener('popstate', onMove);
        return () => {
            globalThis.removeEventListener('focus', onMove);
            globalThis.removeEventListener('pageshow', onPageShow);
            globalThis.removeEventListener('popstate', onMove);
        };
    }, []);

    return null;
}

function hidePrivatePage(): void {
    if (hasUnsavedWork() || !takeSiteLeave()) return;
    document.documentElement.hidden = true;
    reloadPage();
}

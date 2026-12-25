'use client';

import { cn } from 'cn';
import { LogInIcon, WifiOffIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { LoginLink } from '~/components/access/LoginLink';
import { BuildTone, describeBuild } from '~/components/dashboard/buildStatus';
import {
    DashboardRoute,
    isCurrentRoute,
} from '~/components/dashboard/navigation';
import { useIsLasting } from '~/hooks/useIsLasting';
import { EVERY_MINUTE, useNow } from '~/hooks/useNow';
import { useSnapshot } from '~/hooks/useSnapshot';
import { usePathname } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

const OFFLINE_AFTER_MS = 3000;

const ROUTES_WITHOUT_THE_BOOK = [
    DashboardRoute.Editor,
    DashboardRoute.Research,
];

export function ConnectionBar() {
    const t = useTranslations('dashboard');
    const format = useFormat();
    const pathname = usePathname();
    const state = useSnapshot();
    const now = useNow(EVERY_MINUTE);
    const { detail, label, tone } = describeBuild(state, now, t, format);
    const isSignedOut = tone === BuildTone.SignedOut;
    const isOffline = useIsLasting(
        tone === BuildTone.Offline,
        OFFLINE_AFTER_MS,
    );
    const isToldByThePage =
        state.snapshot === null &&
        ROUTES_WITHOUT_THE_BOOK.every(
            (route) => !isCurrentRoute(pathname, route),
        );
    if (isToldByThePage || (!isSignedOut && !isOffline)) return null;
    const Icon = isSignedOut ? LogInIcon : WifiOffIcon;
    return (
        <div
            className={cn(
                'flex h-12 shrink-0 items-center gap-3 border-t px-4 text-sm lg:px-6',
                isSignedOut
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-card text-card-foreground max-[24rem]:h-16',
            )}
            data-slot="connection-bar"
            role={isSignedOut ? 'alert' : 'status'}
        >
            <Icon
                aria-hidden
                className={cn(
                    'size-4 shrink-0',
                    isSignedOut && 'rtl:rotate-180',
                )}
            />
            <p className="line-clamp-2 min-w-0 flex-1 leading-5 max-[24rem]:line-clamp-3">
                <span className="font-medium">{label}.</span>{' '}
                <span className={cn(isSignedOut && 'max-sm:sr-only')}>
                    {detail}
                </span>
            </p>
            {isSignedOut ? <LoginLink /> : null}
        </div>
    );
}

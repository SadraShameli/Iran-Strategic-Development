'use client';

import {
    CircleCheckIcon,
    CircleXIcon,
    LoaderCircleIcon,
    LogInIcon,
    type LucideIcon,
    WifiOffIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BuildTone, describeBuild } from '~/components/dashboard/buildStatus';
import { DashboardRoute } from '~/components/dashboard/navigation';
import { Button } from '~/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';
import { useNow } from '~/hooks/useNow';
import { useSnapshot } from '~/hooks/useSnapshot';
import { LOGIN_PATH } from '~/lib/access/privateRoutes';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

const CLOCK_TICK_MS = 5000;

const TONE_ICON: Readonly<Record<BuildTone, LucideIcon>> = {
    [BuildTone.Failed]: CircleXIcon,
    [BuildTone.Idle]: LoaderCircleIcon,
    [BuildTone.Offline]: WifiOffIcon,
    [BuildTone.Ok]: CircleCheckIcon,
    [BuildTone.SignedOut]: LogInIcon,
};

const TONE_CLASS: Readonly<Record<BuildTone, string>> = {
    [BuildTone.Failed]: 'text-destructive',
    [BuildTone.Idle]: 'animate-spin',
    [BuildTone.Offline]: '',
    [BuildTone.Ok]: '',
    [BuildTone.SignedOut]: 'rtl:rotate-180',
};

const HREF: Readonly<Record<BuildTone, string>> = {
    [BuildTone.Failed]: `${DashboardRoute.Overview}#build`,
    [BuildTone.Idle]: DashboardRoute.Overview,
    [BuildTone.Offline]: DashboardRoute.Overview,
    [BuildTone.Ok]: DashboardRoute.Overview,
    [BuildTone.SignedOut]: LOGIN_PATH,
};

export function BuildStatusBadge() {
    const t = useTranslations('dashboard');
    const format = useFormat();
    const state = useSnapshot();
    const now = useNow(CLOCK_TICK_MS);
    const { detail, label, tone } = describeBuild(state, now, t, format);
    const Icon = TONE_ICON[tone];

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button asChild className="size-8" size="icon" variant="ghost">
                    <Link
                        aria-label={t('buildStatus.announcement', {
                            detail,
                            label,
                        })}
                        data-tone={tone}
                        href={HREF[tone]}
                        target={
                            tone === BuildTone.SignedOut ? '_blank' : undefined
                        }
                    >
                        <Icon aria-hidden className={TONE_CLASS[tone]} />
                    </Link>
                </Button>
            </TooltipTrigger>
            <TooltipContent>
                <p className="font-medium">{label}</p>
                <p className="text-xs opacity-80">{detail}</p>
            </TooltipContent>
        </Tooltip>
    );
}

'use client';

import {
    BookDashedIcon,
    CircleCheckIcon,
    CircleXIcon,
    LoaderCircleIcon,
    LogInIcon,
    type LucideIcon,
    RefreshCwIcon,
    WifiOffIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { LoginLink } from '~/components/access/LoginLink';
import { BuildTone, describeBuild } from '~/components/dashboard/buildStatus';
import { DashboardRoute } from '~/components/dashboard/navigation';
import { Button } from '~/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from '~/components/ui/popover';
import { IconTooltip } from '~/components/ui/tooltip';
import { useAnchorNavigation } from '~/hooks/useAnchorNavigation';
import { useNow } from '~/hooks/useNow';
import { useSnapshot } from '~/hooks/useSnapshot';
import { Link } from '~/lib/i18n/navigation';
import { useFormat } from '~/lib/i18n/useFormat';

const PROBLEMS_HREF = `${DashboardRoute.Overview}#build`;

const TONE_ICON: Readonly<Record<BuildTone, LucideIcon>> = {
    [BuildTone.Empty]: BookDashedIcon,
    [BuildTone.Failed]: CircleXIcon,
    [BuildTone.Idle]: LoaderCircleIcon,
    [BuildTone.Offline]: WifiOffIcon,
    [BuildTone.Ok]: CircleCheckIcon,
    [BuildTone.SignedOut]: LogInIcon,
    [BuildTone.Updating]: RefreshCwIcon,
};

const TONE_CLASS: Readonly<Record<BuildTone, string>> = {
    [BuildTone.Empty]: '',
    [BuildTone.Failed]: 'text-destructive',
    [BuildTone.Idle]: 'motion-safe:animate-spin',
    [BuildTone.Offline]: '',
    [BuildTone.Ok]: '',
    [BuildTone.SignedOut]: 'rtl:rotate-180',
    [BuildTone.Updating]: 'motion-safe:animate-spin',
};

export function BuildStatusBadge() {
    const t = useTranslations('dashboard.buildStatus');
    const tDashboard = useTranslations('dashboard');
    const format = useFormat();
    const state = useSnapshot();
    const now = useNow(
        state.snapshot === null ? [] : [state.snapshot.build.finishedAt],
    );
    const titleId = useId();
    const goToAnchor = useAnchorNavigation();
    const [isOpen, setIsOpen] = useState(false);
    const { detail, label, tone } = describeBuild(
        state,
        now,
        tDashboard,
        format,
    );
    const Icon = TONE_ICON[tone];

    return (
        <Popover onOpenChange={setIsOpen} open={isOpen}>
            <IconTooltip description={detail} label={label}>
                <PopoverTrigger asChild>
                    <Button
                        aria-label={t('announcement', { detail, label })}
                        data-tone={tone}
                        size="icon"
                        variant="ghost"
                    >
                        <Icon aria-hidden className={TONE_CLASS[tone]} />
                    </Button>
                </PopoverTrigger>
            </IconTooltip>
            <PopoverContent align="end" aria-labelledby={titleId}>
                <PopoverHeader>
                    <PopoverTitle id={titleId}>{label}</PopoverTitle>
                    <PopoverDescription>{detail}</PopoverDescription>
                </PopoverHeader>
                {tone === BuildTone.Failed ? (
                    <Button
                        asChild
                        className="mt-3"
                        size="sm"
                        variant="outline"
                    >
                        <Link
                            href={PROBLEMS_HREF}
                            onClick={() => {
                                setIsOpen(false);
                            }}
                            onNavigate={goToAnchor(PROBLEMS_HREF)}
                        >
                            {t('reasons')}
                        </Link>
                    </Button>
                ) : null}
                {tone === BuildTone.SignedOut ? (
                    <div className="mt-3">
                        <LoginLink />
                    </div>
                ) : null}
            </PopoverContent>
        </Popover>
    );
}

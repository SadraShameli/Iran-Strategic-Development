'use client';

import {
    AtSignIcon,
    GlobeIcon,
    LayoutDashboardIcon,
    LogInIcon,
    LogOutIcon,
    MailIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode } from 'react';
import { toast } from 'sonner';

import type { DashboardAccount } from '~/components/access/dashboardAccount';

import { LanguageChoice } from '~/components/access/LanguageChoice';
import { signOut } from '~/components/access/signOut';
import { ThemeChoice } from '~/components/access/ThemeChoice';
import { useMembership } from '~/components/access/useMembership';
import { InstagramIcon } from '~/components/brand/InstagramIcon';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { askBeforeLeaving, LeaveOutcome } from '~/hooks/leaveQuestion';
import { HOME_PATH, LOGIN_PATH } from '~/lib/access/privateRoutes';
import { Link } from '~/lib/i18n/navigation';
import { CONTACT_PATH, INSTAGRAM_URL } from '~/lib/site/contact';

const ROW = 'min-h-9 gap-2 px-2';
const ROUND = 'size-8 justify-center rounded-full p-0';

export function AccountMenu({
    account,
    children,
    ...placement
}: Pick<
    ComponentProps<typeof DropdownMenuContent>,
    'align' | 'alignOffset' | 'side' | 'sideOffset'
> & { readonly account?: DashboardAccount; readonly children: ReactNode }) {
    const t = useTranslations('access');
    const membership = useMembership();
    const leave = async () => {
        const outcome = await signOut();
        if (outcome === LeaveOutcome.Stayed) toast.error(t('signOutFailed'));
        return outcome;
    };
    const isMember = account ? account.member !== null : membership.isMember;
    return (
        <DropdownMenu
            modal={false}
            onOpenChange={(isOpen) => {
                if (isOpen && !account) membership.check();
            }}
        >
            <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="w-60 min-w-60"
                collisionPadding={16}
                {...placement}
            >
                <DropdownMenuItem asChild className={ROW}>
                    {account ? (
                        <Link href="/">
                            <GlobeIcon />
                            {t('menu.site')}
                        </Link>
                    ) : (
                        <Link href={isMember ? HOME_PATH : LOGIN_PATH}>
                            {isMember ? (
                                <LayoutDashboardIcon />
                            ) : (
                                <LogInIcon className="rtl:rotate-180" />
                            )}
                            {isMember ? t('menu.workspace') : t('title')}
                        </Link>
                    )}
                </DropdownMenuItem>
                {isMember ? (
                    <DropdownMenuItem
                        className={ROW}
                        onSelect={() => {
                            void askBeforeLeaving(leave);
                        }}
                    >
                        <LogOutIcon className="rtl:rotate-180" />
                        {t('signOut')}
                    </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <LanguageChoice />
                <ThemeChoice />
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className={ROW}>
                    <Link href={CONTACT_PATH}>
                        <MailIcon />
                        {t('menu.contact')}
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuGroup
                    aria-label={t('menu.socials')}
                    className="flex min-h-9 items-center ps-2 text-sm"
                >
                    <span className="me-auto flex items-center gap-2">
                        <AtSignIcon className="size-4 text-muted-foreground" />
                        {t('menu.socials')}
                    </span>
                    <DropdownMenuItem asChild className={ROUND}>
                        <a
                            aria-label={t('menu.instagram')}
                            href={INSTAGRAM_URL}
                            rel="noopener noreferrer"
                            target="_blank"
                        >
                            <InstagramIcon />
                        </a>
                    </DropdownMenuItem>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

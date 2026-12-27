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
import type { ComponentProps, ReactNode } from 'react';

import type { DashboardAccount } from '~/components/access/dashboardAccount';
import { LanguageChoice } from '~/components/access/LanguageChoice';
import { Membership } from '~/components/access/MembershipCheck';
import { MENU_PANEL, MENU_ROW } from '~/components/access/menuLook';
import { signOut } from '~/components/access/signOut';
import { ThemeChoice } from '~/components/access/ThemeChoice';
import {
    askedMemberId,
    askMembershipAgain,
    useMembership,
} from '~/components/access/useMembership';
import { InstagramIcon } from '~/components/brand/InstagramIcon';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Skeleton } from '~/components/ui/skeleton';
import { toast } from '~/components/ui/toast';
import { askBeforeLeaving, LeaveOutcome } from '~/hooks/leaveQuestion';
import { HOME_PATH, LOGIN_PATH } from '~/lib/access/privateRoutes';
import { useMove } from '~/lib/i18n/moving';
import { Link, usePathname } from '~/lib/i18n/navigation';
import { CONTACT_PATH, INSTAGRAM_URL } from '~/lib/site/contact';

const ROUND = 'size-8 justify-center rounded-full p-0';

export function AccountMenu({
    account,
    children,
    ...placement
}: Pick<
    ComponentProps<typeof DropdownMenuContent>,
    'align' | 'alignOffset' | 'side' | 'sideOffset'
> & {
    readonly account?: DashboardAccount | undefined;
    readonly children: ReactNode;
}) {
    const t = useTranslations('access');
    const asked = useMembership(account === undefined);
    const pathname = usePathname();
    const move = useMove();
    const leave = () =>
        new Promise<LeaveOutcome>((resolve) => {
            move(async () => {
                const outcome = await signOut(
                    account ? (account.member?.id ?? null) : askedMemberId(),
                );
                if (outcome === LeaveOutcome.Stayed) {
                    toast.error(t('signOutFailed'));
                }
                resolve(outcome);
            });
        });
    const isMember = account
        ? account.member !== null
        : asked === Membership.Member;
    return (
        <DropdownMenu
            modal={false}
            onOpenChange={(isOpen) => {
                if (isOpen) void askMembershipAgain();
            }}
        >
            <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className={MENU_PANEL}
                {...placement}
            >
                {account ? (
                    <DropdownMenuItem asChild className={MENU_ROW}>
                        <Link href="/">
                            <GlobeIcon />
                            {t('menu.site')}
                        </Link>
                    </DropdownMenuItem>
                ) : (
                    <EntryRow membership={asked} />
                )}
                <DropdownMenuSeparator />
                <LanguageChoice />
                <ThemeChoice />
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className={MENU_ROW}>
                    <Link
                        aria-current={
                            pathname === CONTACT_PATH ? 'page' : undefined
                        }
                        href={CONTACT_PATH}
                    >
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
                {isMember ? (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className={MENU_ROW}
                            onSelect={() => {
                                void askBeforeLeaving(leave);
                            }}
                        >
                            <LogOutIcon className="rtl:rotate-180" />
                            {t('signOut')}
                        </DropdownMenuItem>
                    </>
                ) : null}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function EntryRow({ membership }: Readonly<{ membership: Membership }>) {
    const t = useTranslations('access');
    const pathname = usePathname();
    if (membership === Membership.Unknown) {
        return (
            <DropdownMenuItem
                aria-label={t('menu.checking')}
                className={`${MENU_ROW} data-disabled:opacity-100`}
                disabled
            >
                <Skeleton className="size-4 rounded-sm bg-accent" />
                <Skeleton className="h-3 w-24 bg-accent" />
            </DropdownMenuItem>
        );
    }
    return (
        <DropdownMenuItem asChild className={MENU_ROW}>
            {membership === Membership.Member ? (
                <Link href={HOME_PATH}>
                    <LayoutDashboardIcon />
                    {t('menu.workspace')}
                </Link>
            ) : (
                <Link
                    aria-current={pathname === LOGIN_PATH ? 'page' : undefined}
                    href={LOGIN_PATH}
                >
                    <LogInIcon className="rtl:rotate-180" />
                    {t('title')}
                </Link>
            )}
        </DropdownMenuItem>
    );
}

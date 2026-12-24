'use client';

import { ChevronsUpDownIcon, UserRoundIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { DashboardAccount } from '~/components/access/dashboardAccount';

import { AccountMenu } from '~/components/access/AccountMenu';
import { Avatar, AvatarFallback } from '~/components/ui/avatar';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '~/components/ui/sidebar';

export function AccountRow({
    account,
}: Readonly<{ account: DashboardAccount }>) {
    const t = useTranslations('access.menu');
    const { member } = account;
    const label = t('label');
    const name = member ? member.name.trim() || member.email : label;
    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <AccountMenu account={account} align="start" side="top">
                    <SidebarMenuButton size="lg" tooltip={name}>
                        <Avatar aria-hidden>
                            <AvatarFallback>
                                {member ? (
                                    initialOf(name)
                                ) : (
                                    <UserRoundIcon className="size-4" />
                                )}
                            </AvatarFallback>
                        </Avatar>
                        <span className="grid min-w-0 flex-1 leading-tight">
                            <bdi className="truncate font-medium">{name}</bdi>
                            {member && name !== member.email ? (
                                <bdi className="truncate text-xs text-muted-foreground">
                                    {member.email}
                                </bdi>
                            ) : null}
                        </span>
                        {member ? (
                            <span className="sr-only">{label}</span>
                        ) : null}
                        <ChevronsUpDownIcon className="text-muted-foreground" />
                    </SidebarMenuButton>
                </AccountMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}

function initialOf(name: string): string {
    const [initial = ''] = name;
    return initial.toLocaleUpperCase();
}

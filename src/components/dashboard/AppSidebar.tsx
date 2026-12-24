'use client';

import type { ComponentProps } from 'react';

import { useTranslations } from 'next-intl';

import type { DashboardAccount } from '~/components/access/dashboardAccount';

import { ViewerStatus } from '~/components/book/viewer/types';
import { useViewerSelector } from '~/components/book/ViewerProvider';
import { Logo } from '~/components/brand/Logo';
import { AccountRow } from '~/components/dashboard/AccountRow';
import {
    DashboardRoute,
    isCurrentRoute,
    navigationFor,
} from '~/components/dashboard/navigation';
import { OutlineNav } from '~/components/dashboard/OutlineNav';
import { SidebarResizeHandle } from '~/components/dashboard/SidebarResizeHandle';
import { useEditing } from '~/components/editor/EditingProvider';
import { SearchField } from '~/components/search/SearchPalette';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '~/components/ui/sidebar';
import { Skeleton } from '~/components/ui/skeleton';
import { useSnapshot } from '~/hooks/useSnapshot';
import { Link, usePathname } from '~/lib/i18n/navigation';

const OUTLINE_PLACEHOLDER_WIDTHS = ['72%', '58%', '80%', '64%', '76%'];

export function AppSidebar({
    account,
    ...props
}: ComponentProps<typeof Sidebar> & { readonly account: DashboardAccount }) {
    const site = useTranslations('common.site');
    const t = useTranslations('dashboard');
    const pathname = usePathname();
    const { snapshot } = useSnapshot();
    const { isEnabled } = useEditing();
    const { setOpenMobile } = useSidebar();
    const activePage = useViewerSelector(
        (state) => (state.status === ViewerStatus.Ready ? state.page : null),
        null,
    );

    return (
        <Sidebar collapsible="icon" {...props}>
            <SidebarHeader>
                <SidebarMenu className="gap-2">
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            asChild
                            size="lg"
                            tooltip={site('name')}
                        >
                            <Link
                                aria-label={site('name')}
                                href={DashboardRoute.Overview}
                                onClick={() => {
                                    setOpenMobile(false);
                                }}
                            >
                                <span className="flex size-8 shrink-0">
                                    <Logo className="size-8" />
                                </span>
                                <span className="grid min-w-0 flex-1 leading-tight">
                                    <span className="truncate font-semibold">
                                        {site('nameLead')}
                                    </span>
                                    <span className="truncate text-xs text-muted-foreground">
                                        {site('nameRest')}
                                    </span>
                                </span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                        <SearchField />
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>
            <SidebarContent
                onClick={({ target }) => {
                    if (target instanceof Element && target.closest('a')) {
                        setOpenMobile(false);
                    }
                }}
            >
                <SidebarGroup>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            {navigationFor(isEnabled).map(
                                ({ href, icon: Icon, title }) => (
                                    <SidebarMenuItem key={href}>
                                        <SidebarMenuButton
                                            aria-current={
                                                isCurrentRoute(pathname, href)
                                                    ? 'page'
                                                    : undefined
                                            }
                                            asChild
                                            isActive={isCurrentRoute(
                                                pathname,
                                                href,
                                            )}
                                            tooltip={t(title)}
                                        >
                                            <Link href={href}>
                                                <Icon />
                                                <span>{t(title)}</span>
                                            </Link>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                ),
                            )}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
                {snapshot ? (
                    <OutlineNav activePage={activePage} snapshot={snapshot} />
                ) : (
                    <SidebarGroup
                        aria-busy
                        className="group-data-[collapsible=icon]:hidden"
                    >
                        <SidebarMenu className="gap-3 px-2 pt-2">
                            {OUTLINE_PLACEHOLDER_WIDTHS.map((width) => (
                                <SidebarMenuItem
                                    className="flex items-center gap-2"
                                    key={width}
                                >
                                    <Skeleton className="size-5 rounded-md" />
                                    <Skeleton
                                        className="h-4"
                                        style={{ width }}
                                    />
                                </SidebarMenuItem>
                            ))}
                        </SidebarMenu>
                    </SidebarGroup>
                )}
            </SidebarContent>
            <SidebarFooter>
                <AccountRow account={account} />
            </SidebarFooter>
            <SidebarResizeHandle />
        </Sidebar>
    );
}

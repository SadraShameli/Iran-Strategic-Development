'use client';

import type { ComponentProps, MouseEvent } from 'react';

import { useTranslations } from 'next-intl';

import type { DashboardAccount } from '~/components/access/dashboardAccount';

import { ViewerStatus } from '~/components/book/viewer/types';
import { useViewerSelector } from '~/components/book/ViewerProvider';
import { Logo } from '~/components/brand/Logo';
import { AccountRow } from '~/components/dashboard/AccountRow';
import {
    DashboardRoute,
    isCurrentRoute,
    NAVIGATION,
} from '~/components/dashboard/navigation';
import { OutlineNav } from '~/components/dashboard/OutlineNav';
import { SidebarResizeHandle } from '~/components/dashboard/SidebarResizeHandle';
import { SearchField } from '~/components/search/SearchPalette';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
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
import { Skeleton, SkeletonRows } from '~/components/ui/skeleton';
import { useSnapshot } from '~/hooks/useSnapshot';
import { Link, usePathname } from '~/lib/i18n/navigation';

export function AppSidebar({
    account,
    ...props
}: ComponentProps<typeof Sidebar> & { readonly account: DashboardAccount }) {
    const site = useTranslations('common.site');
    const t = useTranslations('dashboard');
    const pathname = usePathname();
    const { snapshot, status } = useSnapshot();
    const { setOpenMobile } = useSidebar();
    const activePage = useViewerSelector(
        (state) => (state.status === ViewerStatus.Ready ? state.page : null),
        null,
    );

    const closeDrawer = () => {
        setOpenMobile(false);
    };
    const closeAfterLink = ({ target }: MouseEvent) => {
        if (target instanceof Element && target.closest('a')) closeDrawer();
    };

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
                                onClick={closeDrawer}
                            >
                                <span className="flex size-8 shrink-0">
                                    <Logo className="size-8" />
                                </span>
                                <span className="grid min-w-0 flex-1 leading-tight">
                                    <span className="truncate font-semibold">
                                        {site('name')}
                                    </span>
                                    <span className="truncate text-xs text-muted-foreground">
                                        {site('reform')}
                                    </span>
                                </span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SearchField />
                </SidebarMenu>
            </SidebarHeader>
            <div
                className="flex min-h-0 flex-1 flex-col low:overflow-y-auto"
                data-slot="sidebar-pages"
            >
                <SidebarGroup className="shrink-0">
                    <SidebarGroupContent>
                        <SidebarMenu>
                            {NAVIGATION.map(({ href, icon: Icon, title }) => (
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
                                        <Link href={href} onClick={closeDrawer}>
                                            <Icon />
                                            <span>{t(title)}</span>
                                        </Link>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            ))}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
                <SidebarContent
                    className="low:flex-none"
                    onClick={closeAfterLink}
                >
                    {snapshot ? (
                        <OutlineNav
                            activePage={activePage}
                            snapshot={snapshot}
                        />
                    ) : status === SnapshotStatus.Loading ? (
                        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
                            <SkeletonRows
                                barClassName="h-4"
                                className="gap-3 px-2 pt-2"
                                renderRow={(bar) => (
                                    <div className="flex items-center gap-2">
                                        <Skeleton className="size-5" />
                                        {bar}
                                    </div>
                                )}
                            />
                        </SidebarGroup>
                    ) : null}
                </SidebarContent>
            </div>
            <SidebarFooter onClick={closeAfterLink}>
                <AccountRow account={account} />
            </SidebarFooter>
            <SidebarResizeHandle />
        </Sidebar>
    );
}

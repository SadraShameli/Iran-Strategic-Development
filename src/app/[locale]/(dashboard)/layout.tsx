import type { CSSProperties, ReactNode } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { cookies } from 'next/headers';

import { ViewerProvider } from '~/components/book/ViewerProvider';
import { AppSidebar } from '~/components/dashboard/AppSidebar';
import { OutlineNavigator } from '~/components/dashboard/OutlineNavigator';
import {
    parseSidebarWidth,
    SIDEBAR_WIDTH_COOKIE,
    sidebarWidthStyle,
} from '~/components/dashboard/sidebarWidth';
import { SiteHeader } from '~/components/dashboard/SiteHeader';
import { EditingProvider } from '~/components/editor/EditingProvider';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { SearcherProvider } from '~/components/search/SearcherProvider';
import {
    SearchButton,
    SearchPaletteProvider,
} from '~/components/search/SearchPalette';
import { SnapshotProvider } from '~/components/snapshot/SnapshotProvider';
import { SidebarInset, SidebarProvider } from '~/components/ui/sidebar';
import { Access } from '~/server/access/member';
import { requireMember } from '~/server/access/requireMember';

const SIDEBAR_STATE_COOKIE = 'sidebar_state';

export default async function DashboardLayout({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [entry, jar] = await Promise.all([requireMember(), cookies()]);
    const shellStyle: CSSProperties & Record<`--${string}`, string> = {
        '--header-height': 'calc(var(--spacing) * 12)',
        '--sidebar-width': sidebarWidthStyle(
            parseSidebarWidth(jar.get(SIDEBAR_WIDTH_COOKIE)?.value),
        ),
    };
    return (
        <NextIntlClientProvider>
            <EditingProvider isEnabled>
                <SnapshotProvider>
                    <StructureDialogsProvider>
                        <SearcherProvider>
                            <ViewerProvider>
                                <SearchPaletteProvider>
                                    <SidebarProvider
                                        defaultOpen={
                                            jar.get(SIDEBAR_STATE_COOKIE)
                                                ?.value !== 'false'
                                        }
                                        style={shellStyle}
                                    >
                                        <AppSidebar
                                            account={{
                                                member:
                                                    entry.access ===
                                                    Access.Member
                                                        ? entry.member
                                                        : null,
                                            }}
                                            variant="inset"
                                        />
                                        <SidebarInset className="min-w-0 ring-border md:peer-data-[variant=inset]:border-0 md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ms-0">
                                            <SiteHeader
                                                actions={
                                                    <>
                                                        <SearchButton className="md:hidden" />
                                                        <OutlineNavigator />
                                                    </>
                                                }
                                            />
                                            {children}
                                        </SidebarInset>
                                    </SidebarProvider>
                                </SearchPaletteProvider>
                            </ViewerProvider>
                        </SearcherProvider>
                    </StructureDialogsProvider>
                </SnapshotProvider>
            </EditingProvider>
        </NextIntlClientProvider>
    );
}

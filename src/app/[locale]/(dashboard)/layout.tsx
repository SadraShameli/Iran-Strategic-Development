import type { CSSProperties, ReactNode } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { cookies } from 'next/headers';

import { ViewerProvider } from '~/components/book/ViewerProvider';
import { AppSidebar } from '~/components/dashboard/AppSidebar';
import { OpenDocumentProvider } from '~/components/dashboard/OpenDocument';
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
import { PageSurface, Surface } from '~/components/surface/PageSurface';
import { SidebarInset, SidebarProvider } from '~/components/ui/sidebar';
import { FRAME_TEXTS, pickTexts } from '~/lib/i18n/textGroups';
import { Access } from '~/server/access/member';
import { requireMember } from '~/server/access/requireMember';

export const instant = false;

const SIDEBAR_STATE_COOKIE = 'sidebar_state';

export default async function DashboardLayout({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [entry, jar, messages] = await Promise.all([
        requireMember(),
        cookies(),
        getMessages(),
    ]);
    const shellStyle: CSSProperties & Record<`--${string}`, string> = {
        '--header-height': 'calc(var(--spacing) * 12)',
        '--sidebar-width': sidebarWidthStyle(
            parseSidebarWidth(jar.get(SIDEBAR_WIDTH_COOKIE)?.value),
        ),
    };
    return (
        <NextIntlClientProvider
            messages={pickTexts(messages, FRAME_TEXTS)}
        >
            <PageSurface surface={Surface.Workspace} />
            <EditingProvider>
                <SnapshotProvider>
                    <StructureDialogsProvider>
                        <SearcherProvider>
                            <ViewerProvider>
                                <OpenDocumentProvider>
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
                                            <SidebarInset className="min-w-0 ring-border has-data-[slot=connection-bar]:not-has-data-[slot=ended-login]:[--header-height:--spacing(24)] has-data-[slot=failed-load]:has-[[data-slot=connection-bar][role=status]]:[--header-height:--spacing(12)] has-data-[slot=ended-login]:**:data-[slot=connection-bar]:hidden max-[24rem]:has-[[data-slot=connection-bar][role=status]]:not-has-data-[slot=ended-login]:not-has-data-[slot=failed-load]:[--header-height:--spacing(28)] md:peer-data-[variant=inset]:border-0 md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ms-0 has-data-[slot=failed-load]:[&_[data-slot=connection-bar][role=status]]:hidden">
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
                                </OpenDocumentProvider>
                            </ViewerProvider>
                        </SearcherProvider>
                    </StructureDialogsProvider>
                </SnapshotProvider>
            </EditingProvider>
        </NextIntlClientProvider>
    );
}

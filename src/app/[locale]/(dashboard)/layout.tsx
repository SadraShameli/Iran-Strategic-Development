import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { cookies } from 'next/headers';
import type { CSSProperties, ReactNode } from 'react';

import { EndedLoginGuard } from '~/components/access/EndedLoginGuard';
import { OtherMemberCover } from '~/components/access/OtherMemberCover';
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
import { PageSurface } from '~/components/surface/PageSurface';
import { Surface } from '~/components/surface/Surface';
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
    const member = entry.access === Access.Member ? entry.member : null;
    const shellStyle: CSSProperties & Record<`--${string}`, string> = {
        '--header-height': 'calc(var(--spacing) * 12)',
        '--sidebar-width': sidebarWidthStyle(
            parseSidebarWidth(jar.get(SIDEBAR_WIDTH_COOKIE)?.value),
        ),
    };
    return (
        <NextIntlClientProvider messages={pickTexts(messages, FRAME_TEXTS)}>
            <PageSurface surface={Surface.Workspace} />
            <EditingProvider memberId={member?.id ?? null}>
                <SnapshotProvider>
                    <EndedLoginGuard memberId={member?.id ?? null} />
                    <OtherMemberCover memberId={member?.id ?? null} />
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
                                                account={{ member }}
                                                variant="inset"
                                            />
                                            <SidebarInset className="min-w-0 ring-border [--bars-above:var(--header-height)] has-data-[slot=connection-bar]:not-with-ended-login:[--header-height:--spacing(24)] max-[24rem]:has-[[data-slot=connection-bar][role=status]]:not-with-ended-login:not-with-failed-load:[--header-height:--spacing(28)] md:peer-data-[variant=inset]:border-0 md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ms-0 with-ended-login:**:data-[slot=connection-bar]:hidden with-failed-load:has-[[data-slot=connection-bar][role=status]]:[--header-height:--spacing(12)] with-failed-load:[&_[data-slot=connection-bar][role=status]]:hidden">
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

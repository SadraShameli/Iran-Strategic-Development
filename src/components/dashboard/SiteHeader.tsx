'use client';

import { cn } from 'cn';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, Suspense, useMemo } from 'react';

import { ControlButton } from '~/components/book/ControlButton';
import { ViewerStatus } from '~/components/book/viewer/types';
import { useViewerSelector } from '~/components/book/ViewerProvider';
import { BuildStatusBadge } from '~/components/dashboard/BuildStatusBadge';
import { EditorCrumbs } from '~/components/dashboard/EditorCrumbs';
import { LocationCrumbs } from '~/components/dashboard/LocationCrumbs';
import {
    DashboardRoute,
    isCurrentRoute,
    routeTitle,
} from '~/components/dashboard/navigation';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbList,
} from '~/components/ui/breadcrumb';
import { Separator } from '~/components/ui/separator';
import { SidebarTrigger } from '~/components/ui/sidebar';
import { useBrowserHistory } from '~/hooks/useBrowserHistory';
import { useSnapshot } from '~/hooks/useSnapshot';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { Outline } from '~/lib/book/outline';
import { navTree } from '~/lib/book/outlineTree';
import { usePathname } from '~/lib/i18n/navigation';

export function SiteHeader({ actions }: Readonly<{ actions?: ReactNode }>) {
    const t = useTranslations('dashboard');
    const pathname = usePathname();
    const isBook = isCurrentRoute(pathname, DashboardRoute.Book);

    return (
        <header className="@container/bar sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center gap-2 rounded-t-xl border-b bg-background/95 backdrop-blur transition-[width,height] ease-linear supports-backdrop-filter:bg-background/80">
            <div className="flex w-full min-w-0 items-center gap-1 px-4 lg:gap-2 lg:px-6">
                <SidebarTrigger
                    aria-label={t('header.toggleSidebar')}
                    className="-ms-1.5 rtl:[&_svg]:-scale-x-100"
                />
                <HistoryButtons />
                <Separator
                    className="mx-2 hidden data-[orientation=vertical]:h-4 @md/bar:block"
                    orientation="vertical"
                />
                <Breadcrumb
                    aria-label={t('header.breadcrumb')}
                    className="min-w-0 flex-1"
                >
                    <BreadcrumbList className="flex-nowrap text-base">
                        <BreadcrumbItem
                            className={cn(
                                'min-w-0 @max-lg/bar:not-last:sr-only @lg/bar:not-last:shrink-0',
                                isBook && 'not-last:sr-only',
                            )}
                        >
                            <h1 className="truncate font-medium text-foreground">
                                {t(routeTitle(pathname))}
                            </h1>
                        </BreadcrumbItem>
                        {isBook ? <CurrentLocation /> : null}
                        {isCurrentRoute(pathname, DashboardRoute.Editor) ? (
                            <Suspense fallback={null}>
                                <EditorCrumbs />
                            </Suspense>
                        ) : null}
                    </BreadcrumbList>
                </Breadcrumb>
                <div className="-me-2 flex shrink-0 items-center gap-1">
                    {actions}
                    <BuildStatusBadge />
                </div>
            </div>
        </header>
    );
}

function CurrentLocation() {
    const { snapshot } = useSnapshot();
    const page = useViewerSelector(
        (state) => (state.status === ViewerStatus.Ready ? state.page : null),
        null,
    );
    const outline = useMemo(
        () => (snapshot ? Outline.fromSnapshot(snapshot) : null),
        [snapshot],
    );
    const location = useMemo(
        () => (outline && page !== null ? outline.locate(page) : null),
        [outline, page],
    );
    const tree = useMemo(
        () => (snapshot ? navTree(bookStructure(snapshot)) : []),
        [snapshot],
    );
    return <LocationCrumbs location={location} tree={tree} />;
}

function HistoryButtons() {
    const t = useTranslations('dashboard.header');
    const { back, canGoBack, canGoForward, forward } = useBrowserHistory();
    return (
        <div className="hidden items-center @md/bar:flex">
            <ControlButton
                className="rtl:[&_svg]:rotate-180"
                disabled={!canGoBack}
                icon={ArrowLeftIcon}
                label={t('back')}
                onClick={back}
                variant="ghost"
            />
            <ControlButton
                className="rtl:[&_svg]:rotate-180"
                disabled={!canGoForward}
                icon={ArrowRightIcon}
                label={t('forward')}
                onClick={forward}
                variant="ghost"
            />
        </div>
    );
}

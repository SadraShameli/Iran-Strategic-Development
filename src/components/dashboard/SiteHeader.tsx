'use client';

import { cn } from 'cn';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentType, type ReactNode, Suspense, useMemo } from 'react';

import { ViewerStatus } from '~/components/book/viewer/types';
import { useViewerSelector } from '~/components/book/ViewerProvider';
import { BuildStatusBadge } from '~/components/dashboard/BuildStatusBadge';
import { ConnectionBar } from '~/components/dashboard/ConnectionBar';
import { EditorCrumbs } from '~/components/dashboard/EditorCrumbs';
import { LocationCrumbs } from '~/components/dashboard/LocationCrumbs';
import {
    DashboardRoute,
    isCurrentRoute,
    isKnownAddress,
    routeTitle,
} from '~/components/dashboard/navigation';
import { DocumentCrumb, SearchCrumb } from '~/components/dashboard/OpenCrumbs';
import { TabTitle } from '~/components/dashboard/TabTitle';
import { ControlButton } from '~/components/toolbar/ControlButton';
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
import { entryName } from '~/lib/book/labels';
import { Outline } from '~/lib/book/outline';
import { navTree } from '~/lib/book/outlineTree';
import { usePathname } from '~/lib/i18n/navigation';

const ROUTE_CRUMBS: readonly (readonly [DashboardRoute, ComponentType])[] = [
    [DashboardRoute.Editor, EditorCrumbs],
    [DashboardRoute.Research, DocumentCrumb],
    [DashboardRoute.Search, SearchCrumb],
];

export function SiteHeader({ actions }: Readonly<{ actions?: ReactNode }>) {
    const t = useTranslations('dashboard');
    const pathname = usePathname();
    const problem = useTranslations('common.problem');
    const isKnown = isKnownAddress(pathname);
    const isBook = isKnown && isCurrentRoute(pathname, DashboardRoute.Book);
    const [, RouteCrumb] =
        ROUTE_CRUMBS.find(
            ([route]) => isKnown && isCurrentRoute(pathname, route),
        ) ?? [];

    return (
        <header className="@container/bar sticky top-0 z-10 flex h-(--header-height) shrink-0 flex-col rounded-t-xl border-b bg-background transition-[width,height] ease-linear">
            <div className="flex min-h-0 w-full min-w-0 flex-1 items-center gap-1 px-4 lg:gap-2 lg:px-6">
                <SidebarTrigger
                    className="-ms-1.5 rtl:[&_svg]:-scale-x-100"
                    hasShortcut={
                        !isCurrentRoute(pathname, DashboardRoute.Editor)
                    }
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
                                {isKnown
                                    ? t(routeTitle(pathname))
                                    : problem('missingTitle')}
                            </h1>
                        </BreadcrumbItem>
                        {isBook ? <CurrentLocation /> : null}
                        {RouteCrumb ? (
                            <Suspense fallback={null}>
                                <RouteCrumb />
                            </Suspense>
                        ) : null}
                    </BreadcrumbList>
                </Breadcrumb>
                <div className="-me-2 flex shrink-0 items-center gap-1">
                    {actions}
                    <BuildStatusBadge />
                </div>
            </div>
            <ConnectionBar />
        </header>
    );
}

function CurrentLocation() {
    const { snapshot } = useSnapshot();
    const page = useViewerSelector(
        (state) => (state.status === ViewerStatus.Idle ? null : state.page),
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
    const entry = location?.chapter ?? location?.note;
    return (
        <>
            {entry ? <TabTitle name={entryName(entry)} /> : null}
            <LocationCrumbs location={location} tree={tree} />
        </>
    );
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

import {
    BookOpenIcon,
    FilePenLineIcon,
    LayoutDashboardIcon,
    LibraryIcon,
    type LucideIcon,
    TextSearchIcon,
} from 'lucide-react';

import type { MessageKey } from '~/lib/i18n/Translator';

export enum DashboardRoute {
    Book = '/book',
    Editor = '/edit',
    Overview = '/dashboard',
    Research = '/research',
    Search = '/search',
}

export interface NavigationItem {
    readonly href: DashboardRoute;
    readonly icon: LucideIcon;
    readonly title: MessageKey<'dashboard'>;
}

export const NAVIGATION: readonly NavigationItem[] = [
    {
        href: DashboardRoute.Overview,
        icon: LayoutDashboardIcon,
        title: 'navigation.overview',
    },
    { href: DashboardRoute.Book, icon: BookOpenIcon, title: 'navigation.book' },
    {
        href: DashboardRoute.Editor,
        icon: FilePenLineIcon,
        title: 'navigation.editor',
    },
    {
        href: DashboardRoute.Research,
        icon: LibraryIcon,
        title: 'navigation.research',
    },
    {
        href: DashboardRoute.Search,
        icon: TextSearchIcon,
        title: 'navigation.search',
    },
];

const ADDRESSES: ReadonlySet<string> = new Set(
    NAVIGATION.map(({ href }) => href),
);

export function isCurrentRoute(
    pathname: string,
    route: DashboardRoute,
): boolean {
    const path: string = route;
    return pathname === path || pathname.startsWith(`${path}/`);
}

export function isKnownAddress(pathname: string): boolean {
    return ADDRESSES.has(pathname);
}

export function routeTitle(pathname: string): MessageKey<'dashboard'> {
    return (
        NAVIGATION.find(({ href }) => isCurrentRoute(pathname, href))?.title ??
        'navigation.book'
    );
}

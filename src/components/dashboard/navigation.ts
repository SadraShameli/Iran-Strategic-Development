import {
    BookOpenIcon,
    FilePenLineIcon,
    LayoutDashboardIcon,
    LibraryIcon,
    type LucideIcon,
    SearchIcon,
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
    readonly isEditing?: boolean;
    readonly title: MessageKey<'dashboard'>;
}

const NAVIGATION: readonly NavigationItem[] = [
    {
        href: DashboardRoute.Overview,
        icon: LayoutDashboardIcon,
        title: 'navigation.overview',
    },
    { href: DashboardRoute.Book, icon: BookOpenIcon, title: 'navigation.book' },
    {
        href: DashboardRoute.Editor,
        icon: FilePenLineIcon,
        isEditing: true,
        title: 'navigation.editor',
    },
    {
        href: DashboardRoute.Research,
        icon: LibraryIcon,
        title: 'navigation.research',
    },
    {
        href: DashboardRoute.Search,
        icon: SearchIcon,
        title: 'navigation.search',
    },
];

export function isCurrentRoute(
    pathname: string,
    route: DashboardRoute,
): boolean {
    const path: string = route;
    return pathname === path || pathname.startsWith(`${path}/`);
}

export function navigationFor(isEditingEnabled: boolean): NavigationItem[] {
    return NAVIGATION.filter((item) => isEditingEnabled || !item.isEditing);
}

export function routeTitle(pathname: string): MessageKey<'dashboard'> {
    return (
        NAVIGATION.find(({ href }) => isCurrentRoute(pathname, href))?.title ??
        'navigation.book'
    );
}

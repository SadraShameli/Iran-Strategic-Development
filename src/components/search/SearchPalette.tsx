'use client';

import { SearchIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    createContext,
    type ReactNode,
    use,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from 'react';

import {
    DashboardRoute,
    isCurrentRoute,
} from '~/components/dashboard/navigation';
import { useSearcher } from '~/components/search/SearcherProvider';
import { LazyWindow } from '~/components/state/LazyWindow';
import { Button } from '~/components/ui/button';
import { ShortcutKeys } from '~/components/ui/kbd';
import {
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '~/components/ui/sidebar';
import { IconTooltip } from '~/components/ui/tooltip';
import { useAskAgain } from '~/hooks/useAskAgain';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { useSnapshot } from '~/hooks/useSnapshot';
import { type BookNode, bookStructure } from '~/lib/book/editing/bookStructure';
import { isModShortcut, MOD_KEY } from '~/lib/i18n/keyPress';
import { usePathname, useRouter } from '~/lib/i18n/navigation';
import { LazyPart } from '~/lib/request/LazyPart';

const DRAWER_BUTTON = '[data-slot="sidebar-trigger"]';
const NO_NODES: readonly BookNode[] = [];

export const searchPalette = new LazyPart(async () => {
    const { SearchPaletteDialog } =
        await import('~/components/search/SearchPaletteDialog');
    return SearchPaletteDialog;
});

const OpenPaletteContext = createContext<(() => void) | null>(null);

export function SearchButton({ className }: Readonly<{ className?: string }>) {
    const t = useTranslations('search');
    const openPalette = useOpenPalette();
    if (useIsSearchPage()) return null;
    return (
        <IconTooltip label={t('label')} shortcut="Control+K">
            <Button
                aria-haspopup="dialog"
                aria-label={t('label')}
                className={className}
                onClick={({ currentTarget }) => {
                    currentTarget.focus({ focusVisible: false });
                    openPalette();
                }}
                size="icon"
                variant="ghost"
            >
                <SearchIcon />
            </Button>
        </IconTooltip>
    );
}

export function SearchField() {
    const t = useTranslations('search');
    const openPalette = useOpenPalette();
    const { setOpenMobile } = useSidebar();
    if (useIsSearchPage()) return null;
    return (
        <SidebarMenuItem>
            <SidebarMenuButton
                aria-haspopup="dialog"
                className="rounded-lg text-muted-foreground"
                onClick={({ currentTarget }) => {
                    currentTarget.focus({ focusVisible: false });
                    setOpenMobile(false);
                    openPalette();
                }}
                tooltip={t('label')}
                variant="outline"
            >
                <SearchIcon />
                <span className="min-w-0 flex-1 truncate">
                    {t('placeholder')}
                </span>
                <ShortcutKeys keys={[MOD_KEY, 'K']} />
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
}

export function SearchPaletteProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [isOpen, setIsOpen] = useState(false);
    const router = useRouter();
    const askAgain = useAskAgain();
    const { snapshot, status } = useSnapshot();
    const searcher = useSearcher();
    const structure = useMemo(
        () => (snapshot ? bookStructure(snapshot) : NO_NODES),
        [snapshot],
    );

    const { remember, restore } = useReturnFocus(DRAWER_BUTTON);
    const openPalette = useCallback(() => {
        remember();
        setIsOpen(true);
    }, [remember]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (!isModShortcut(event, 'k')) return;
            event.preventDefault();
            if (isOpen) setIsOpen(false);
            else openPalette();
        };
        globalThis.addEventListener('keydown', onKeyDown);
        return () => {
            globalThis.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen, openPalette]);

    return (
        <OpenPaletteContext value={openPalette}>
            {children}
            <LazyWindow
                part={searchPalette}
                window={{
                    isOpen,
                    onCloseAutoFocus: restore,
                    onNavigate: (href) => {
                        setIsOpen(false);
                        askAgain(href);
                        router.push(href);
                    },
                    onOpenChange: setIsOpen,
                    pageCount: snapshot?.book.pageCount ?? 0,
                    searcher,
                    status,
                    structure,
                }}
            />
        </OpenPaletteContext>
    );
}

function useIsSearchPage(): boolean {
    return isCurrentRoute(usePathname(), DashboardRoute.Search);
}

function useOpenPalette(): () => void {
    const openPalette = use(OpenPaletteContext);
    if (!openPalette) {
        throw new Error(
            'useOpenPalette must be used within a SearchPaletteProvider.',
        );
    }
    return openPalette;
}

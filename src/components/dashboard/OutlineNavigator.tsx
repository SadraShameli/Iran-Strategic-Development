'use client';

import { ListTreeIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { bookHref, scopeHref } from '~/components/book/bookLocation';
import { ViewerStatus } from '~/components/book/viewer/types';
import {
    useViewerController,
    useViewerSelector,
} from '~/components/book/ViewerProvider';
import { LazyWindow } from '~/components/state/LazyWindow';
import { Button } from '~/components/ui/button';
import { ShortcutKeys } from '~/components/ui/kbd';
import { IconTooltip } from '~/components/ui/tooltip';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { useSnapshot } from '~/hooks/useSnapshot';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { type NavNode, navTree } from '~/lib/book/outlineTree';
import { isModShortcut, MOD_KEY } from '~/lib/i18n/keyPress';
import { useRouter } from '~/lib/i18n/navigation';
import { LazyPart } from '~/lib/request/LazyPart';

const NO_NODES: readonly NavNode[] = [];

export const outlineNavigator = new LazyPart(async () => {
    const { OutlineNavigatorDialog } =
        await import('~/components/dashboard/OutlineNavigatorDialog');
    return OutlineNavigatorDialog;
});

export function OutlineNavigator() {
    const t = useTranslations('dashboard.navigator');
    const [isOpen, setIsOpen] = useState(false);
    const router = useRouter();
    const controller = useViewerController();
    const { snapshot, status } = useSnapshot();
    const activePage = useViewerSelector(
        (state) => (state.status === ViewerStatus.Ready ? state.page : null),
        null,
    );
    const tree = useMemo(
        () => (snapshot ? navTree(bookStructure(snapshot)) : NO_NODES),
        [snapshot],
    );

    const { remember, restore } = useReturnFocus();
    const open = useCallback(() => {
        remember();
        setIsOpen(true);
    }, [remember]);

    useEffect(() => {
        const onKeyDown = (event: globalThis.KeyboardEvent) => {
            if (!isModShortcut(event, 'j')) return;
            event.preventDefault();
            if (isOpen) setIsOpen(false);
            else open();
        };
        globalThis.addEventListener('keydown', onKeyDown);
        return () => {
            globalThis.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen, open]);

    const onGo = (node: NavNode) => {
        setIsOpen(false);
        const destination =
            node.top === null
                ? { page: node.page }
                : { page: node.page, top: node.top };
        if (controller) {
            controller.goTo(destination);
            return;
        }
        router.push(
            node.scope ? scopeHref(node.scope) : bookHref({ page: node.page }),
        );
    };

    return (
        <>
            <IconTooltip label={t('openOutline')} shortcut="Control+J">
                <Button
                    aria-haspopup="dialog"
                    className="size-8 gap-2 px-2 font-normal text-muted-foreground @3xl/bar:w-auto @3xl/bar:justify-between @3xl/bar:border @3xl/bar:border-input @3xl/bar:px-2.5 @4xl/bar:pe-1.5 pointer-coarse:min-w-11"
                    onClick={({ currentTarget }) => {
                        currentTarget.focus({ focusVisible: false });
                        open();
                    }}
                    variant="ghost"
                >
                    <span className="flex items-center gap-2">
                        <ListTreeIcon />
                        <span className="sr-only @3xl/bar:not-sr-only">
                            {t('outline')}
                        </span>
                    </span>
                    <ShortcutKeys
                        className="hidden @4xl/bar:inline-flex"
                        keys={[MOD_KEY, 'J']}
                    />
                </Button>
            </IconTooltip>
            <LazyWindow
                part={outlineNavigator}
                window={{
                    activePage,
                    isOpen,
                    onCloseAutoFocus: restore,
                    onGo,
                    onOpenChange: setIsOpen,
                    status,
                    tree,
                }}
            />
        </>
    );
}

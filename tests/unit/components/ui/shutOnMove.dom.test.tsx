import {
    act,
    Activity,
    type ComponentType,
    type ReactNode,
    StrictMode,
} from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted, settle } from '~tests/unit/components/dom';

import { MovingProvider } from '~/components/moving/MovingProvider';
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '~/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '~/components/ui/popover';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
} from '~/components/ui/select';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '~/components/ui/sheet';
import { useMove } from '~/lib/i18n/moving';

type Root = ComponentType<{
    readonly children: ReactNode;
    readonly defaultOpen?: boolean;
    readonly onOpenChange?: (isOpen: boolean) => void;
    readonly open?: boolean;
}>;

const KINDS: readonly (readonly [string, Root, ReactNode])[] = [
    [
        'alert-dialog',
        AlertDialog,
        <AlertDialogContent key="content">
            <AlertDialogTitle>Question</AlertDialogTitle>
            <AlertDialogDescription>What now?</AlertDialogDescription>
        </AlertDialogContent>,
    ],
    [
        'dialog',
        Dialog,
        <DialogContent key="content">
            <DialogTitle>Window</DialogTitle>
            <DialogDescription>To look at</DialogDescription>
        </DialogContent>,
    ],
    [
        'dropdown-menu',
        DropdownMenu,
        [
            <DropdownMenuTrigger key="trigger">Menu</DropdownMenuTrigger>,
            <DropdownMenuContent key="content">Rows</DropdownMenuContent>,
        ],
    ],
    [
        'popover',
        Popover,
        [
            <PopoverTrigger key="trigger">Note</PopoverTrigger>,
            <PopoverContent key="content">Words</PopoverContent>,
        ],
    ],
    [
        'select',
        Select,
        [
            <SelectTrigger key="trigger" />,
            <SelectContent key="content">
                <SelectItem value="one">One</SelectItem>
            </SelectContent>,
        ],
    ],
    [
        'sheet',
        Sheet,
        <SheetContent key="content">
            <SheetTitle>Sheet</SheetTitle>
            <SheetDescription>At the side</SheetDescription>
        </SheetContent>,
    ],
];

function Leave() {
    const move = useMove();
    return (
        <button
            id="leave"
            onClick={() => {
                move(vi.fn());
            }}
            type="button"
        >
            leave
        </button>
    );
}

describe('what lies open over a page', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    const opened = (slot: string) =>
        document.querySelector(`[data-slot="${slot}-content"]`);

    function goBack(): Promise<void> {
        act(() => {
            globalThis.dispatchEvent(new PopStateEvent('popstate'));
        });
        return settle();
    }

    it.each(KINDS)(
        'closes when Back is pressed: %s',
        async (slot, Kind, parts) => {
            view = mount(<Kind defaultOpen>{parts}</Kind>);
            await settle();
            expect(opened(slot)).not.toBeNull();

            await goBack();

            expect(opened(slot)).toBeNull();
        },
    );

    it.each(KINDS)(
        'closes when a link leads on: %s',
        async (slot, Kind, parts) => {
            view = mount(
                <MovingProvider>
                    <Leave />
                    <Kind defaultOpen>{parts}</Kind>
                </MovingProvider>,
            );
            await settle();
            expect(opened(slot)).not.toBeNull();

            click(document.querySelector('#leave'));
            await settle();

            expect(opened(slot)).toBeNull();
        },
    );

    it.each(KINDS)(
        'is closed when a page that was left comes back: %s',
        async (slot, Kind, parts) => {
            const page = (mode: 'hidden' | 'visible') => (
                <Activity mode={mode}>
                    <Kind defaultOpen>{parts}</Kind>
                </Activity>
            );
            vi.stubGlobal('location', { pathname: '/book' });
            view = mount(page('visible'));
            await settle();
            expect(opened(slot)).not.toBeNull();

            vi.stubGlobal('location', { pathname: '/dashboard' });
            view.rerender(page('hidden'));
            await settle();
            view.rerender(page('visible'));
            await settle();

            expect(opened(slot)).toBeNull();
        },
    );

    it('is not told to close when React mounts it twice in development', async () => {
        const onOpenChange = vi.fn();
        view = mount(
            <StrictMode>
                <Dialog onOpenChange={onOpenChange} open>
                    {KINDS[1]?.[2]}
                </Dialog>
            </StrictMode>,
        );
        await settle();

        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('leaves the choice to whoever holds it open, and asks once', async () => {
        const onOpenChange = vi.fn();
        const window = (open: boolean) => (
            <Dialog onOpenChange={onOpenChange} open={open}>
                {KINDS[1]?.[2]}
            </Dialog>
        );
        view = mount(window(true));

        await goBack();
        expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
        expect(opened('dialog')).not.toBeNull();
        view.rerender(window(false));
        await goBack();

        expect(onOpenChange).toHaveBeenCalledTimes(1);
        expect(opened('dialog')).toBeNull();
    });
});

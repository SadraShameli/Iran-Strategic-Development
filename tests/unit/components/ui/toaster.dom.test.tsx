import { toast as sonner } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { Dialog, DialogContent, DialogTitle } from '~/components/ui/dialog';
import { Sheet, SheetContent, SheetTitle } from '~/components/ui/sheet';
import { Toaster } from '~/components/ui/sonner';
import { toast } from '~/components/ui/toast';

const LONGEST_MESSAGE_MS = 60_000;

function closeCross(): HTMLElement | null {
    return document.body.querySelector('[data-close-button]');
}

function pressOn(element: Element | null): void {
    element?.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, cancelable: true }),
    );
    click(element);
}

function shownToasts(): string[] {
    return [
        ...document.body.querySelectorAll<HTMLElement>('[data-sonner-toast]'),
    ]
        .filter((element) => element.dataset.removed !== 'true')
        .map((element) => textOf(element));
}

describe('the messages of the site', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
        sonner.dismiss();
        view?.unmount();
        view = undefined;
        vi.useRealTimers();
        document.body.replaceChildren();
    });

    it('keeps an error until it is closed and lets other messages go', async () => {
        view = mount(<Toaster closeLabel="Close" dir="ltr" />);
        toast.error('It went wrong');
        toast.success('It went well');
        await settle();
        expect(shownToasts()).toHaveLength(2);

        await vi.advanceTimersByTimeAsync(LONGEST_MESSAGE_MS);
        await settle();

        expect(shownToasts()).toEqual(['It went wrong']);
        expect(closeCross()?.getAttribute('aria-label')).toBe('Close');
        click(closeCross());
        await settle();
        expect(shownToasts()).toEqual([]);
    });

    it.each([
        ['ltr', 'right'],
        ['rtl', 'left'],
    ] as const)(
        'stands away from the sidebar in %s',
        async (direction, side) => {
            view = mount(<Toaster closeLabel="Close" dir={direction} />);
            toast.success('Saved');
            await settle();

            const { dataset } =
                document.body.querySelector<HTMLElement>(
                    '[data-sonner-toaster]',
                ) ?? {};
            expect(dataset?.yPosition).toBe('bottom');
            expect(dataset?.xPosition).toBe(side);
        },
    );

    it.each([
        [
            'window',
            <Dialog defaultOpen key="dialog">
                <DialogContent aria-describedby={undefined}>
                    <DialogTitle>Add</DialogTitle>
                </DialogContent>
            </Dialog>,
        ],
        [
            'side panel',
            <Sheet defaultOpen key="sheet">
                <SheetContent aria-describedby={undefined}>
                    <SheetTitle>Add</SheetTitle>
                </SheetContent>
            </Sheet>,
        ],
    ])(
        'closes a message without closing the %s under it',
        async (_, window) => {
            view = mount(
                <>
                    {window}
                    <Toaster closeLabel="Close" dir="ltr" />
                </>,
            );
            toast.error('It went wrong');
            await settle(20);

            pressOn(closeCross());
            await settle();

            expect(shownToasts()).toEqual([]);
            expect(document.body.querySelector('[role="dialog"]')).not.toBe(
                null,
            );
        },
    );
});

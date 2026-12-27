import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    focus,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
} from '~tests/unit/components/dom';

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';

describe('the focus after a menu', () => {
    let view: Mounted;
    let trigger: HTMLButtonElement;

    beforeEach(async () => {
        view = mount(
            <DropdownMenu>
                <DropdownMenuTrigger>menu</DropdownMenuTrigger>
                <DropdownMenuContent>
                    <DropdownMenuItem>choose</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>,
        );
        const button = view.container.querySelector('button');
        if (!button) throw new Error('no trigger');
        trigger = button;
        focus(trigger);
        press(trigger, 'Enter');
        await settle();
    });

    afterEach(() => {
        view.unmount();
        document.body.replaceChildren();
        vi.restoreAllMocks();
    });

    it('returns without a ring when the choice was made with the mouse', async () => {
        const focused = vi.spyOn(trigger, 'focus');

        act(() => {
            roleNamed('menuitem', 'choose')?.dispatchEvent(
                new PointerEvent('pointerup', { bubbles: true }),
            );
        });
        await settle();

        expect(roleNamed('menuitem', 'choose')).toBeNull();
        expect(focused.mock.calls).toEqual([[{ focusVisible: false }]]);
    });

    it('returns without a ring after a press beside the menu', async () => {
        const focused = vi.spyOn(trigger, 'focus');

        act(() => {
            document.body.dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true, button: 0 }),
            );
        });
        await settle();

        expect(roleNamed('menuitem', 'choose')).toBeNull();
        expect(focused.mock.calls).toEqual([[{ focusVisible: false }]]);
    });

    it('returns with its ring when the choice was made with a key', async () => {
        const focused = vi.spyOn(trigger, 'focus');

        press(roleNamed('menuitem', 'choose'), 'Enter');
        await settle();

        expect(roleNamed('menuitem', 'choose')).toBeNull();
        expect(focused).toHaveBeenCalled();
        expect(focused).not.toHaveBeenCalledWith({ focusVisible: false });
    });
});

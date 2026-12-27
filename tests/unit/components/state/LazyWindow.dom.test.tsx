import { act, type ComponentType, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    focus,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import {
    LazyWindow,
    type LazyWindowProps,
} from '~/components/state/LazyWindow';
import { Dialog, DialogContent, DialogTitle } from '~/components/ui/dialog';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { LazyPart } from '~/lib/request/LazyPart';

function Counter({ isOpen, onCloseAutoFocus, onOpenChange }: LazyWindowProps) {
    const [count, setCount] = useState(0);
    return (
        <Dialog onOpenChange={onOpenChange} open={isOpen}>
            <DialogContent
                aria-describedby={undefined}
                onCloseAutoFocus={onCloseAutoFocus}
            >
                <DialogTitle>Counter</DialogTitle>
                <button
                    onClick={() => {
                        setCount(count + 1);
                    }}
                >
                    {`Counted ${String(count)}`}
                </button>
            </DialogContent>
        </Dialog>
    );
}

function Opener({
    part,
}: Readonly<{ part: LazyPart<ComponentType<LazyWindowProps>> }>) {
    const [isOpen, setIsOpen] = useState(false);
    const { remember, restore } = useReturnFocus();
    return (
        <>
            <button
                onClick={() => {
                    remember();
                    setIsOpen(!isOpen);
                }}
            >
                Open
            </button>
            <LazyWindow
                part={part}
                window={{
                    isOpen,
                    onCloseAutoFocus: restore,
                    onOpenChange: setIsOpen,
                }}
            />
        </>
    );
}

describe('a window whose code comes when it is wanted', () => {
    let view: Mounted;
    let answer: PromiseWithResolvers<ComponentType<LazyWindowProps>>;
    const ask = vi.fn();

    beforeEach(() => {
        ask.mockReset();
        answer = Promise.withResolvers();
        const part = new LazyPart(() => {
            ask();
            return answer.promise;
        });
        view = mount(<Opener part={part} />);
    });

    afterEach(() => {
        view.unmount();
        document.body.replaceChildren();
    });

    const opener = () =>
        view.container.querySelector<HTMLButtonElement>(':scope > button');
    const dialog = () => document.querySelector('[role="dialog"]');
    const arrive = async () => {
        await act(async () => {
            answer.resolve(Counter);
            await answer.promise;
        });
        await settle();
    };

    it('is asked for only when somebody comes near', () => {
        expect(ask).not.toHaveBeenCalled();

        focus(opener());

        expect(ask).toHaveBeenCalledTimes(1);
        expect(dialog()).toBeNull();
    });

    it('says that it is loading after an early press and then takes over', async () => {
        focus(opener());
        click(opener());
        expect(dialog()?.getAttribute('aria-busy')).toBe('true');
        expect(textOf(dialog())).toContain('Loading');

        await arrive();
        expect(textOf(dialog())).toContain('Counted 0');
        expect(dialog()?.contains(document.activeElement)).toBe(true);

        press(dialog(), 'Escape');
        await settle();
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(opener());
    });

    it('gives the focus back when it is closed before it has come', async () => {
        focus(opener());
        click(opener());
        press(dialog(), 'Escape');
        await settle();

        expect(document.activeElement).toBe(opener());
        await arrive();
        expect(dialog()).toBeNull();
    });

    it('is as it was left when it opens again', async () => {
        focus(opener());
        click(opener());
        await arrive();
        click(dialog()?.querySelector('button') ?? null);
        press(dialog(), 'Escape');
        await settle();

        focus(opener());
        click(opener());

        expect(textOf(dialog())).toContain('Counted 1');
        expect(ask).toHaveBeenCalledTimes(1);
    });
});

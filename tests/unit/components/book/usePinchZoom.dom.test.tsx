import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { type PinchTarget, usePinchZoom } from '~/hooks/usePinchZoom';

interface WheelInit {
    readonly clientX?: number;
    readonly clientY?: number;
    readonly ctrlKey?: boolean;
    readonly deltaY: number;
}

function Harness({ target }: Readonly<{ target: PinchTarget }>) {
    return <div data-testid="pane" ref={usePinchZoom(target)} />;
}

async function nextFrame(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => requestAnimationFrame(resolve));
    });
}

function wheel(
    element: Element | null,
    { clientX = 0, clientY = 0, ctrlKey = false, deltaY }: WheelInit,
): WheelEvent {
    const event = new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY,
    });
    const modifiers = Object.entries({ clientX, clientY, ctrlKey });
    for (const [name, value] of modifiers) {
        Object.defineProperty(event, name, { value });
    }
    element?.dispatchEvent(event);
    return event;
}

describe('usePinchZoom', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    function render() {
        const pinch = vi.fn<PinchTarget['pinch']>();
        const target: PinchTarget = { pinch };
        view = mount(<Harness target={target} />);
        const pane = view.container.querySelector(
            ':scope [data-testid="pane"]',
        );
        return { pane, pinch };
    }

    it('zooms around the pointer on a trackpad pinch, once per frame', async () => {
        const { pane, pinch } = render();

        const first = wheel(pane, {
            clientX: 40,
            clientY: 60,
            ctrlKey: true,
            deltaY: -5,
        });
        wheel(pane, { clientX: 42, clientY: 64, ctrlKey: true, deltaY: -5 });
        await nextFrame();

        expect(first.defaultPrevented).toBe(true);
        expect(pinch).toHaveBeenCalledTimes(1);
        const [factor, origin] = pinch.mock.calls[0] ?? [];
        expect(factor).toBeGreaterThan(1);
        expect(origin).toEqual({ x: 42, y: 64 });
    });

    it('lets plain scrolling through', async () => {
        const { pane, pinch } = render();

        const scroll = wheel(pane, { deltaY: 120 });
        await nextFrame();

        expect(scroll.defaultPrevented).toBe(false);
        expect(pinch).not.toHaveBeenCalled();
    });

    it('stops listening once unmounted', async () => {
        const { pane, pinch } = render();
        view?.unmount();
        view = undefined;

        wheel(pane, { ctrlKey: true, deltaY: -5 });
        await nextFrame();

        expect(pinch).not.toHaveBeenCalled();
    });
});

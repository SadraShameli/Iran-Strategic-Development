import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { type FullscreenHandle, useFullscreen } from '~/hooks/useFullscreen';

const latest: { handle?: FullscreenHandle } = {};

function define(name: string, value: unknown): void {
    Object.defineProperty(document, name, { configurable: true, value });
}

function Harness() {
    const handle = useFullscreen();
    latest.handle = handle;
    return <p>{handle.isFullscreen ? 'full' : 'windowed'}</p>;
}

function setFullscreenElement(element: Element | null): void {
    define('fullscreenElement', element);
    document.dispatchEvent(new Event('fullscreenchange'));
}

describe('useFullscreen', () => {
    let view: Mounted | undefined;
    const root = document.documentElement;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        latest.handle = undefined;
        for (const name of [
            'exitFullscreen',
            'fullscreenElement',
            'fullscreenEnabled',
        ]) {
            Reflect.deleteProperty(document, name);
        }
        Reflect.deleteProperty(root, 'requestFullscreen');
    });

    it('takes the whole page fullscreen for reading and back again', async () => {
        define('fullscreenEnabled', true);
        const exit = vi.fn(() => {
            setFullscreenElement(null);
            return Promise.resolve();
        });
        define('exitFullscreen', exit);
        Object.defineProperty(root, 'requestFullscreen', {
            configurable: true,
            value: vi.fn(() => {
                setFullscreenElement(root);
                return Promise.resolve();
            }),
        });
        view = mount(<Harness />);

        expect(latest.handle?.isSupported).toBe(true);
        await act(async () => {
            latest.handle?.toggle();
            await Promise.resolve();
        });
        expect(textOf(view.container)).toBe('full');

        await act(async () => {
            latest.handle?.toggle();
            await Promise.resolve();
        });
        expect(exit).toHaveBeenCalledTimes(1);
        expect(textOf(view.container)).toBe('windowed');
    });

    it('reports when the browser cannot go fullscreen', () => {
        define('fullscreenEnabled', false);
        view = mount(<Harness />);

        expect(latest.handle?.isSupported).toBe(false);
    });
});

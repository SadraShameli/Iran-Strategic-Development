import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StoryCanvas } from '~/components/front/StoryCanvas';
import { StoryProvider } from '~/components/front/StoryProvider';

import { mount, type Mounted, settle } from '../dom';

const field = vi.hoisted(() => ({
    dispose: vi.fn(),
    prepare: vi.fn(),
    render: vi.fn(),
    resize: vi.fn(),
    setLight: vi.fn<(isLight: boolean) => void>(),
}));

const made = vi.hoisted(() => vi.fn());

vi.mock('~/components/front/scene/PointField', () => ({
    PointField: class {
        readonly dispose = field.dispose;
        readonly prepare = field.prepare;
        readonly render = field.render;
        readonly resize = field.resize;
        readonly setLight = field.setLight;

        constructor() {
            made();
        }
    },
}));

describe('StoryCanvas', () => {
    let view: Mounted | undefined;
    const root = document.documentElement;

    beforeEach(() => {
        vi.stubGlobal(
            'requestAnimationFrame',
            vi.fn(() => 1),
        );
        vi.stubGlobal('cancelAnimationFrame', vi.fn());
        Object.defineProperty(document, 'fonts', {
            configurable: true,
            value: { ready: Promise.resolve() },
        });
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        Reflect.deleteProperty(document, 'fonts');
        root.classList.remove('dark');
        vi.clearAllMocks();
        vi.unstubAllGlobals();
    });

    async function show(): Promise<void> {
        view = mount(
            <StoryProvider>
                <StoryCanvas />
            </StoryProvider>,
        );
        await vi.waitFor(() => {
            expect(view?.container.querySelector('canvas')?.dataset.ready).toBe(
                '',
            );
        });
    }

    it.each([
        ['light', false, true],
        ['dark', true, false],
    ])('starts in the %s theme', async (_, isDark, isLight) => {
        root.classList.toggle('dark', isDark);

        await show();

        expect(field.setLight.mock.calls).toEqual([[isLight]]);
    });

    it('repaints when the theme arrives or changes after the first painting', async () => {
        await show();
        field.setLight.mockClear();

        root.classList.add('dark');
        await vi.waitFor(() => {
            expect(field.setLight).toHaveBeenLastCalledWith(false);
        });
        root.classList.remove('dark');
        await vi.waitFor(() => {
            expect(field.setLight).toHaveBeenLastCalledWith(true);
        });

        expect(field.render).not.toHaveBeenCalled();
    });

    it('lets go of the canvas and the theme when it leaves the page', async () => {
        await show();
        expect(field.dispose).not.toHaveBeenCalled();
        view?.unmount();
        view = undefined;
        expect(field.dispose).toHaveBeenCalledTimes(1);
        field.setLight.mockClear();

        root.classList.add('dark');
        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(field.setLight).not.toHaveBeenCalled();
    });

    it('builds nothing behind the login form until the window is wide', async () => {
        const width = new EventTarget();
        const oneColumn = Object.assign(width, { matches: true });
        vi.stubGlobal('matchMedia', (query: string) =>
            query.includes('64rem') ? oneColumn : { matches: false },
        );
        view = mount(
            <StoryProvider>
                <StoryCanvas isLoginOnly />
            </StoryProvider>,
        );
        await settle(20);
        expect(made).not.toHaveBeenCalled();

        oneColumn.matches = false;
        width.dispatchEvent(new Event('change'));
        await vi.waitFor(() => {
            expect(view?.container.querySelector('canvas')?.dataset.ready).toBe(
                '',
            );
        });
        width.dispatchEvent(new Event('change'));
        await settle(20);
        expect(made).toHaveBeenCalledTimes(1);
    });
});

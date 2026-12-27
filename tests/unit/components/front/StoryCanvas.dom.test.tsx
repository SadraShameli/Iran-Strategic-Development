import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, settle } from '~tests/unit/components/dom';

import { StoryCanvas } from '~/components/front/StoryCanvas';
import { StoryProvider } from '~/components/front/StoryProvider';

const field = vi.hoisted(() => ({
    dispose: vi.fn(),
    prepare: vi.fn<(signal: AbortSignal) => Promise<boolean>>(),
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

        constructor(...given: readonly unknown[]) {
            made(...given);
        }
    },
}));

describe('StoryCanvas', () => {
    let view: Mounted | undefined;
    const root = document.documentElement;

    beforeEach(() => {
        field.prepare.mockResolvedValue(true);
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

    it('shows the canvas only after everything is prepared', async () => {
        const prepared = Promise.withResolvers<boolean>();
        field.prepare.mockReturnValue(prepared.promise);
        view = mount(
            <StoryProvider>
                <StoryCanvas />
            </StoryProvider>,
        );
        await vi.waitFor(() => {
            expect(field.prepare).toHaveBeenCalled();
        });
        root.classList.add('dark');
        await settle(20);
        const canvas = view.container.querySelector('canvas');
        expect(canvas?.dataset.ready).toBeUndefined();
        expect(field.setLight).not.toHaveBeenCalled();

        prepared.resolve(true);
        await vi.waitFor(() => {
            expect(canvas?.dataset.ready).toBe('');
        });
        expect(field.setLight.mock.calls).toEqual([[false]]);
    });

    it('lets go of a canvas that the reader left while it was prepared', async () => {
        const prepared = Promise.withResolvers<boolean>();
        field.prepare.mockReturnValue(prepared.promise);
        view = mount(
            <StoryProvider>
                <StoryCanvas />
            </StoryProvider>,
        );
        await vi.waitFor(() => {
            expect(field.prepare).toHaveBeenCalled();
        });
        view.unmount();
        view = undefined;
        expect(field.prepare.mock.calls[0]?.[0].aborted).toBe(true);

        prepared.resolve(false);
        await vi.waitFor(() => {
            expect(field.dispose).toHaveBeenCalledTimes(1);
        });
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

    it('starts the story at once and draws when the plan is known', async () => {
        const layers = Promise.withResolvers<number | undefined>();
        const listen = vi.spyOn(globalThis, 'addEventListener');
        view = mount(
            <StoryProvider>
                <StoryCanvas layers={layers.promise} />
            </StoryProvider>,
        );
        await settle(20);
        expect(listen.mock.calls.map(([type]) => type)).toContain('scroll');
        expect(made).not.toHaveBeenCalled();

        layers.resolve(4);
        await vi.waitFor(() => {
            expect(made).toHaveBeenCalledTimes(1);
        });
        expect(made.mock.calls[0]?.[2]).toBe(4);
        listen.mockRestore();
    });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PointField } from '~/components/front/scene/PointField';

import { StoryLoop } from '~/components/front/StoryLoop';
import { StoryState } from '~/components/front/StoryState';

const VIEWPORT = 1000;
const WIDTH = 1000;
const TURN_MS = 2300;
const FRAME_MS = 40;
const BOXES = {
    claim: [1000, 2700],
    closing: [24_000, 1000],
    cycle: [3700, 1000],
    horizons: [18_800, 5200],
    lands: [9200, 7600],
    plan: [17_400, 1300],
    school: [4700, 4200],
} as const;
const PAGE_HEIGHT = 25_000;
const SECTIONS = ['problem', 'plan', 'horizons'] as const;
const SECTION_TOPS = { horizons: 18_800, plan: 16_900, problem: 1000 };
const MARK_CENTRES = { horizons: 800, plan: 600, problem: 200 };

interface Options {
    readonly hasPlan?: boolean;
    readonly isLoginOnly?: boolean;
    readonly isReduced?: boolean;
}

describe('StoryLoop', () => {
    const story = { frames: [] as FrameRequestCallback[], now: 0 };
    const render = vi.fn();
    let loop: StoryLoop | undefined;
    let state: StoryState;
    let root: HTMLElement;
    let isNarrow = false;

    function box(element: HTMLElement, top: number, height: number): void {
        vi.spyOn(element, 'getBoundingClientRect').mockImplementation(
            () => new DOMRect(0, top - scrollY, WIDTH, height),
        );
    }

    function part(name: string): HTMLElement {
        const element = document.createElement('div');
        element.dataset.story = name;
        root.append(element);
        return element;
    }

    function begin({
        hasPlan = true,
        isLoginOnly = false,
        isReduced = false,
    }: Options = {}): void {
        for (const [name, [top, height]] of Object.entries(BOXES)) {
            if (name !== 'plan' || hasPlan) box(part(name), top, height);
        }
        for (const id of SECTIONS) {
            const mark = part('milestone');
            mark.dataset.for = id;
            vi.spyOn(mark, 'getBoundingClientRect').mockReturnValue(
                new DOMRect(MARK_CENTRES[id] - 2, 0, 4, 4),
            );
            if (id === 'plan' && !hasPlan) continue;
            const section = part('section');
            section.id = id;
            box(section, SECTION_TOPS[id], 100);
        }
        part('word');
        part('read');
        state = new StoryState();
        if (isReduced) state.update({ isHeld: true });
        loop = new StoryLoop(root, state, {
            firstYear: 2026,
            isLoginOnly,
            isReduced,
            isRightToLeft: false,
        });
        loop.start();
        loop.use({
            dispose: vi.fn(),
            prepare: vi.fn(),
            render,
            resize: vi.fn(),
            setLight: vi.fn(),
        } as Partial<PointField> as PointField);
    }

    function run(milliseconds: number): void {
        const end = story.now + milliseconds;
        while (story.now < end) {
            story.now += FRAME_MS;
            for (const frame of story.frames.splice(0)) frame(story.now);
        }
    }

    function scrollToPlace(top: number): void {
        vi.stubGlobal('scrollY', top);
        dispatchEvent(new Event('scroll'));
    }

    function trail(): number {
        const [read] = root.querySelectorAll<HTMLElement>(
            '[data-story="read"]',
        );
        return Number(read?.style.getPropertyValue('--at'));
    }

    function reached(): (string | undefined)[] {
        return [
            ...root.querySelectorAll<HTMLElement>(
                '[data-story="milestone"][data-reached]',
            ),
        ].map((mark) => mark.dataset.for);
    }

    beforeEach(() => {
        story.frames = [];
        story.now = 0;
        isNarrow = false;
        root = document.createElement('div');
        document.body.append(root);
        vi.stubGlobal('innerHeight', VIEWPORT);
        vi.stubGlobal('innerWidth', WIDTH);
        vi.stubGlobal('scrollY', 0);
        vi.stubGlobal(
            'requestAnimationFrame',
            (frame: FrameRequestCallback) => {
                story.frames.push(frame);
                return story.frames.length;
            },
        );
        vi.stubGlobal('cancelAnimationFrame', vi.fn());
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: query.includes('64rem') && isNarrow,
        }));
        const page = document.documentElement;
        vi.spyOn(page, 'scrollHeight', 'get').mockReturnValue(PAGE_HEIGHT);
        vi.spyOn(page, 'clientWidth', 'get').mockReturnValue(WIDTH);
        Object.defineProperty(document, 'fonts', {
            configurable: true,
            value: { ready: Promise.resolve() },
        });
    });

    afterEach(() => {
        loop?.stop();
        loop = undefined;
        root.remove();
        render.mockClear();
        Reflect.deleteProperty(document, 'fonts');
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('waits a whole turn after the reader chose another cycle', () => {
        begin();
        scrollToPlace(BOXES.cycle[0]);
        run(TURN_MS + 1500);
        const before = state.current.turn;

        state.update({ turn: before + 1 });
        run(TURN_MS - 200);
        expect(state.current.turn).toBe(before + 1);

        run(400);
        expect(state.current.turn).toBe(before + 2);
    });

    it('shows the first step for a whole turn when the cycle comes near', () => {
        begin();
        run(5000);
        scrollToPlace(BOXES.cycle[0]);
        run(1500);

        expect(state.current.turn).toBe(0);
    });

    it('rests with reduced motion until something changes', () => {
        begin({ isReduced: true });
        run(400);
        render.mockClear();
        run(2000);
        expect(render).not.toHaveBeenCalled();

        scrollToPlace(BOXES.lands[0] + 3000);
        run(400);
        expect(render).toHaveBeenCalled();
        expect(state.current.place).toBeGreaterThan(0);

        render.mockClear();
        run(2000);
        expect(render).not.toHaveBeenCalled();

        state.update({ layer: 3 });
        run(400);
        expect(render).toHaveBeenLastCalledWith(
            expect.objectContaining({ layer: 3 }),
        );
    });

    it('goes on with reduced motion when the reader starts the cycle', () => {
        begin({ isReduced: true });
        scrollToPlace(BOXES.cycle[0]);
        run(400);
        state.update({ isHeld: false });
        run(TURN_MS + 200);

        expect(state.current.turn).toBe(1);
    });

    it('leaves the words alone while the claim is far away', () => {
        begin();
        run(200);
        const [word] = root.querySelectorAll<HTMLElement>(
            '[data-story="word"]',
        );
        if (!word) throw new Error('no word');
        const write = vi.spyOn(word.style, 'setProperty');
        run(400);
        expect(write).not.toHaveBeenCalled();

        scrollToPlace(BOXES.claim[0] + 800);
        run(400);
        expect(write).toHaveBeenCalled();
    });

    it('draws nothing behind the login form that covers the canvas', () => {
        isNarrow = true;
        begin({ isLoginOnly: true });
        run(400);
        expect(render).not.toHaveBeenCalled();

        isNarrow = false;
        dispatchEvent(new Event('resize'));
        run(400);
        expect(render).toHaveBeenCalled();
    });

    it('takes the width of one column from the style sheet', () => {
        isNarrow = true;
        begin();
        run(80);

        expect(render).toHaveBeenLastCalledWith(
            expect.objectContaining({ isNarrow: true }),
        );
    });

    it.each([true, false])(
        'reaches every milestone when its section begins (plan: %s)',
        (hasPlan) => {
            begin({ hasPlan, isReduced: true });
            const ids = SECTIONS.filter((id) => hasPlan || id !== 'plan');
            for (const [index, id] of ids.entries()) {
                const start = SECTION_TOPS[id] - VIEWPORT * 0.4;
                scrollToPlace(start - 2);
                run(200);
                expect(reached()).toEqual(ids.slice(0, index));

                scrollToPlace(start);
                run(200);
                expect(reached()).toEqual(ids.slice(0, index + 1));
                expect(trail()).toBeCloseTo(MARK_CENTRES[id] / WIDTH);
            }
        },
    );
});

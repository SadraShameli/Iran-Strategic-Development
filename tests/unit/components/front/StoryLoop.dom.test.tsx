import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PointField } from '~/components/front/scene/PointField';

import { StoryLoop } from '~/components/front/StoryLoop';
import { StoryState } from '~/components/front/StoryState';

const VIEWPORT = 1000;
const WIDTH = 1000;
const LINE_WIDTH = 950;
const TURN_MS = 2300;
const FRAME_MS = 40;
const VERBS = 7;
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
const SECTION_HEIGHT = 400;
const READING_LINE = VIEWPORT * 0.4;
const MARK_CENTRES = { horizons: 800, plan: 600, problem: 200 };

interface Options {
    readonly hasPlan?: boolean;
    readonly isLoginOnly?: boolean;
    readonly isReduced?: boolean;
}

function middleOf(id: (typeof SECTIONS)[number]): number {
    return SECTION_TOPS[id] + SECTION_HEIGHT / 2 - READING_LINE;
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
            box(section, SECTION_TOPS[id], SECTION_HEIGHT);
        }
        part('word');
        part('verbs');
        for (let verb = 0; verb < VERBS; verb += 1) part('verb');
        vi.spyOn(part('read'), 'getBoundingClientRect').mockReturnValue(
            new DOMRect(0, 64, LINE_WIDTH, 1),
        );
        part('horizon-trail');
        for (let wheel = 0; wheel < 4; wheel += 1) part('digit');
        box(part('lands-stage'), BOXES.lands[0] + 100, 400);
        box(part('calm'), BOXES.lands[0] + 600, 300);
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

    function trail(value = '--at'): number {
        const [read] = root.querySelectorAll<HTMLElement>(
            '[data-story="read"]',
        );
        return Number(read?.style.getPropertyValue(value));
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

    function shownYear(): string {
        return [...root.querySelectorAll<HTMLElement>('[data-story="digit"]')]
            .map((wheel) => wheel.style.getPropertyValue('--digit'))
            .join('');
    }

    function yearLine(): number {
        const line = root.querySelector<HTMLElement>(
            '[data-story="horizon-trail"]',
        );
        return Number(line?.style.getPropertyValue('--at'));
    }

    it.each([true, false])(
        'stands on a whole year wherever the reader stops (reduced: %s)',
        (isReduced) => {
            begin({ isReduced });
            const [top, height] = BOXES.horizons;
            for (let step = 0; step <= 20; step += 1) {
                scrollToPlace(top + (height - VIEWPORT) * (step / 20));
                run(3000);
                expect(shownYear()).toMatch(/^20\d\d$/u);
            }
            expect(shownYear()).toBe('2071');
            expect(state.current.horizon).toBe(3);
        },
    );

    it('rolls through the years while the reader scrolls', () => {
        begin();
        const [top, height] = BOXES.horizons;
        scrollToPlace(top);
        run(3000);
        scrollToPlace(top + (height - VIEWPORT) * 0.3);
        const seen = new Set<string>();
        for (let frame = 0; frame < 40; frame += 1) {
            run(FRAME_MS);
            seen.add(shownYear());
        }

        expect([...seen].some((year) => year.includes('.'))).toBe(true);
        expect(shownYear()).toBe('2036');
        expect(yearLine()).toBeCloseTo(1 / 3);
        expect(state.current.horizon).toBe(1);
    });

    it.each([true, false])(
        'chooses one verb wherever the reader stops (reduced: %s)',
        (isReduced) => {
            begin({ isReduced });
            const [top, height] = BOXES.school;
            const chosen = new Set<number>();
            for (let step = 0; step <= 30; step += 1) {
                scrollToPlace(top + (height - VIEWPORT) * (step / 30));
                run(3000);
                const lit = [
                    ...root.querySelectorAll<HTMLElement>(
                        '[data-story="verb"]',
                    ),
                ].map((verb) => Number(verb.style.getPropertyValue('--lit')));
                expect(lit.filter((value) => value === 1)).toHaveLength(1);
                expect(lit.filter((value) => value === 0)).toHaveLength(
                    VERBS - 1,
                );
                chosen.add(lit.indexOf(1));
            }
            expect([...chosen]).toEqual([0, 1, 2, 3, 4, 5, 6]);
        },
    );

    it('tells the drawing where its room and the texts are', () => {
        begin({ isReduced: true });
        scrollToPlace(BOXES.lands[0]);
        run(400);

        expect(render).toHaveBeenLastCalledWith(
            expect.objectContaining({
                calm: [
                    { bottom: 900, edge: 32, left: 0, right: WIDTH, top: 600 },
                ],
                stages: { lands: { height: 4, width: 10, x: 0, y: 2 } },
            }),
        );
    });

    it('reads the places before it writes, so a frame lays the page out once', () => {
        begin({ isReduced: true });
        run(400);
        const order: string[] = [];
        const [digit] = root.querySelectorAll<HTMLElement>(
            '[data-story="digit"]',
        );
        const [calm] = root.querySelectorAll<HTMLElement>(
            '[data-story="calm"]',
        );
        if (!digit || !calm) throw new Error('no such part');
        const { style } = digit;
        const write = style.setProperty.bind(style);
        vi.spyOn(style, 'setProperty').mockImplementation((name, value) => {
            order.push('write');
            write(name, value);
        });
        vi.spyOn(calm, 'getBoundingClientRect').mockImplementation(() => {
            order.push('read');
            return new DOMRect(0, 0, WIDTH, 100);
        });
        const [top, height] = BOXES.horizons;
        scrollToPlace(top + (height - VIEWPORT) * 0.5);
        run(FRAME_MS);

        expect(order).toEqual(['read', 'write']);
    });

    it.each([true, false])(
        'draws with the places of a year that has just changed (reduced: %s)',
        (isReduced) => {
            begin({ isReduced });
            const [calm] = root.querySelectorAll<HTMLElement>(
                '[data-story="calm"]',
            );
            if (!calm) throw new Error('no such part');
            const [top, height] = BOXES.horizons;
            vi.spyOn(calm, 'getBoundingClientRect').mockImplementation(
                () => new DOMRect(0, 0, shownYear() === '2071' ? 90 : 100, 100),
            );
            scrollToPlace(top + height - VIEWPORT);
            run(3000);

            expect(shownYear()).toBe('2071');
            expect(render).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    calm: [expect.objectContaining({ right: 90 })],
                }),
            );
        },
    );

    it('lights no layer while every part is closed', () => {
        begin({ isReduced: true });
        state.update({ layer: null });
        run(400);

        expect(render).toHaveBeenLastCalledWith(
            expect.objectContaining({ layerLight: 0 }),
        );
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

    it('starts where the reader already is', () => {
        scrollToPlace(middleOf('plan'));
        begin();
        run(FRAME_MS);

        expect(trail()).toBeCloseTo(MARK_CENTRES.plan / LINE_WIDTH);
        expect(reached()).toEqual(['problem', 'plan']);
    });

    it('moves calmly and lights a milestone when the dot is there', () => {
        begin();
        run(400);
        scrollToPlace(SECTION_TOPS.plan);
        run(600);
        const place = trail();
        expect(place).toBeGreaterThan(MARK_CENTRES.problem / LINE_WIDTH);
        expect(place).toBeLessThan(MARK_CENTRES.plan / LINE_WIDTH);
        expect(reached()).toEqual(['problem']);

        run(5000);
        expect(trail()).toBeGreaterThan(MARK_CENTRES.plan / LINE_WIDTH);
        expect(reached()).toEqual(['problem', 'plan']);
    });

    it('marks a section from its start, before the dot is at its milestone', () => {
        begin({ isReduced: true });
        scrollToPlace(SECTION_TOPS.plan - READING_LINE);
        run(200);

        expect(state.current.section).toBe('plan');
        expect(reached()).toEqual(['problem']);
        expect(trail()).toBeLessThan(MARK_CENTRES.plan / LINE_WIDTH);
    });

    it('stretches its tail on the way down and draws it in on the way up', () => {
        begin();
        scrollToPlace(9000);
        run(2 * FRAME_MS);
        expect(trail('--rush')).toBeGreaterThan(0);
        expect(trail('--tail')).toBe(1);

        run(5000);
        scrollToPlace(1000);
        run(8 * FRAME_MS);
        expect(trail('--rush')).toBeLessThan(0.05);
        expect(trail('--tail')).toBeLessThan(0.3);

        run(5000);
        expect(trail('--tail')).toBeGreaterThan(0.99);
    });

    it.each([true, false])(
        'reaches every milestone in the middle of its section (plan: %s)',
        (hasPlan) => {
            begin({ hasPlan, isReduced: true });
            const ids = SECTIONS.filter((id) => hasPlan || id !== 'plan');
            for (const [index, id] of ids.entries()) {
                const middle = middleOf(id);
                scrollToPlace(middle - 2);
                run(200);
                expect(reached()).toEqual(ids.slice(0, index));

                scrollToPlace(middle);
                run(200);
                expect(reached()).toEqual(ids.slice(0, index + 1));
                expect(trail()).toBeCloseTo(MARK_CENTRES[id] / LINE_WIDTH);
            }
        },
    );
});

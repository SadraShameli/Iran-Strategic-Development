import { clamp, smooth } from '~/components/front/scene/easing';

export enum Scene {
    Closing = 'closing',
    Cycle = 'cycle',
    Horizons = 'horizons',
    Lands = 'lands',
    Login = 'login',
    Plan = 'plan',
    Problem = 'problem',
    Quiet = 'quiet',
    Welcome = 'welcome',
}

export interface Moment {
    readonly blend: number;
    readonly from: Scene;
    readonly to: Scene;
}

export interface SceneSpan {
    readonly end: number;
    readonly scene: Scene;
    readonly start: number;
}

export interface SectionBox {
    readonly height: number;
    readonly top: number;
}

export interface StoryLayout {
    readonly claim: SectionBox;
    readonly closing: SectionBox;
    readonly cycle: SectionBox;
    readonly horizons: SectionBox;
    readonly lands: SectionBox;
    readonly plan: null | SectionBox;
    readonly school: SectionBox;
    readonly viewport: number;
}

export interface YearSteps {
    readonly growth: number;
    readonly progress: number;
    readonly years: number;
}

const FIRST_YEARS = 10;
const SECOND_YEARS = 15;
const THIRD_YEARS = 20;

export function horizonSteps(progress: number): YearSteps {
    const first = smooth(0.06, 0.26, progress);
    const second = smooth(0.36, 0.56, progress);
    const third = smooth(0.68, 0.9, progress);
    return {
        growth: first * 0.34 + second * 0.34 + third * 0.62,
        progress: (first + second + third) / 3,
        years:
            first * FIRST_YEARS + second * SECOND_YEARS + third * THIRD_YEARS,
    };
}

export function momentAt(spans: readonly SceneSpan[], scroll: number): Moment {
    const index = Math.max(
        0,
        spans.findLastIndex((span) => scroll >= span.start),
    );
    const span = spans[index];
    if (span === undefined) {
        return { blend: 0, from: Scene.Welcome, to: Scene.Welcome };
    }
    const next = spans[index + 1];
    if (next === undefined || scroll <= span.end) {
        return { blend: 0, from: span.scene, to: span.scene };
    }
    return {
        blend: clamp((scroll - span.end) / (next.start - span.end)),
        from: span.scene,
        to: next.scene,
    };
}

export function sceneSpans(layout: StoryLayout): SceneSpan[] {
    const { claim, closing, cycle, horizons, lands, plan, school, viewport } =
        layout;
    return [
        { end: viewport * 0.12, scene: Scene.Welcome, start: 0 },
        {
            end: bottom(claim) - viewport * 1.15,
            scene: Scene.Problem,
            start: claim.top - viewport * 0.1,
        },
        {
            end: bottom(cycle) - viewport * 0.85,
            scene: Scene.Cycle,
            start: cycle.top - viewport * 0.12,
        },
        {
            end: lands.top - viewport * 0.8,
            scene: Scene.Quiet,
            start: school.top + viewport * 0.05,
        },
        {
            end: bottom(lands) - viewport * 0.95,
            scene: Scene.Lands,
            start: lands.top - viewport * 0.08,
        },
        ...(plan === null
            ? []
            : [
                  {
                      end: bottom(plan) - viewport * 0.75,
                      scene: Scene.Plan,
                      start: plan.top - viewport * 0.4,
                  },
              ]),
        {
            end: bottom(horizons) - viewport,
            scene: Scene.Horizons,
            start: horizons.top - viewport * 0.02,
        },
        {
            end: Infinity,
            scene: Scene.Closing,
            start: bottom(closing) - viewport * 1.02,
        },
    ];
}

export function stageProgress(
    { height, top }: SectionBox,
    viewport: number,
    scroll: number,
): number {
    return clamp((scroll - top) / Math.max(1, height - viewport));
}

export function yearDigits(year: number): [number, number, number, number] {
    const ones = year % 10;
    const tens = (Math.floor(year / 10) % 10) + Math.max(0, ones - 9);
    return [Math.floor(year / 1000), Math.floor(year / 100) % 10, tens, ones];
}

function bottom({ height, top }: SectionBox): number {
    return top + height;
}

import { clamp, mix, smooth } from '~/components/front/scene/easing';
import { HORIZON_OFFSETS } from '~/components/front/years';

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

export interface Beat {
    readonly lit: Period;
    readonly struck: null | Period;
}

export interface Moment {
    readonly blend: number;
    readonly from: Scene;
    readonly to: Scene;
}

export interface Period {
    readonly end: number;
    readonly start: number;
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

const YEAR_STOPS = [0, ...HORIZON_OFFSETS] as const;
const GROWTH_STOPS = [0, 0.34, 0.68, 1.3] as const;
const LIGHTING = 3;
const STRIKING = 3;
const CLAIM_START = -0.08;
const CLAIM_END = 0.84;
const STEP_SPANS = [
    [0.06, 0.26],
    [0.36, 0.56],
    [0.68, 0.9],
] as const;

export function claimBeats(rejections: readonly boolean[]): Beat[] {
    let now = 0;
    let free = 0;
    const beats = rejections.map((isRejected) => {
        const start = isRejected ? now : Math.max(now, free);
        const bright = start + LIGHTING;
        now = isRejected ? bright : start + 1;
        const lit = { end: bright, start };
        if (!isRejected) return { lit, struck: null };
        free = bright + STRIKING;
        return { lit, struck: { end: free, start: bright } };
    });
    const total = Math.max(now - 1 + LIGHTING, free);
    const placed = ({ end, start }: Period): Period => ({
        end: mix(CLAIM_START, CLAIM_END, end / total),
        start: mix(CLAIM_START, CLAIM_END, start / total),
    });
    return beats.map(({ lit, struck }) => ({
        lit: placed(lit),
        struck: struck && placed(struck),
    }));
}

export function growthAfter(years: number): number {
    return valueAfter(years, GROWTH_STOPS);
}

export function horizonsReached(years: number): number {
    return HORIZON_OFFSETS.filter((offset) => years >= offset).length;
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
        {
            end: Math.max(viewport * 0.12, claim.top - viewport * 0.88),
            scene: Scene.Welcome,
            start: 0,
        },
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

export function valueAfter(years: number, stops: readonly number[]): number {
    const next = YEAR_STOPS.findIndex((stop) => stop > years);
    if (next === -1) return stops.at(-1) ?? 0;
    const [from = 0, to = 0] = YEAR_STOPS.slice(next - 1);
    const [start = 0, end = start] = stops.slice(next - 1);
    return mix(start, end, (years - from) / (to - from));
}

export function verbAt(progress: number, count: number): number {
    return clamp(Math.floor(progress * count), 0, Math.max(0, count - 1));
}

export function wholeYearsAt(progress: number): number {
    const years = STEP_SPANS.map(
        ([start, end], step) =>
            smooth(start, end, progress) *
            ((YEAR_STOPS[step + 1] ?? 0) - (YEAR_STOPS[step] ?? 0)),
    );
    return Math.round(years.reduce((sum, passed) => sum + passed, 0));
}

export function yearDigits(year: number): [number, number, number, number] {
    const ones = year % 10;
    const tens = (Math.floor(year / 10) % 10) + Math.max(0, ones - 9);
    return [Math.floor(year / 1000), Math.floor(year / 100) % 10, tens, ones];
}

function bottom({ height, top }: SectionBox): number {
    return top + height;
}

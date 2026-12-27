import type {
    CalmPlace,
    PointField,
} from '~/components/front/scene/PointField';
import type { PointerPlace, Stage } from '~/components/front/scene/poses';
import type { StoryState } from '~/components/front/StoryState';

import { COUNTRY_PLACES } from '~/components/front/countries';
import { type Milestone, trailPosition } from '~/components/front/milestones';
import { approach, clamp, mix, smooth } from '~/components/front/scene/easing';
import { IRAN_CENTRE, type Place } from '~/components/front/scene/places';
import {
    type Beat,
    claimBeats,
    growthAfter,
    horizonsReached,
    type Moment,
    momentAt,
    type Period,
    Scene,
    type SceneSpan,
    sceneSpans,
    type SectionBox,
    stageProgress,
    type StoryLayout,
    valueAfter,
    verbAt,
    wholeYearsAt,
    yearDigits,
} from '~/components/front/scene/timeline';

enum Trail {
    Horizons = 'horizon-trail',
    Lands = 'lands-trail',
    Read = 'read',
}

export interface StoryOptions {
    readonly firstYear: number;
    readonly isLoginOnly: boolean;
    readonly isReduced: boolean;
    readonly isRightToLeft: boolean;
}

interface MarkedMilestone extends Milestone {
    readonly mark: HTMLElement;
}

interface Measures {
    readonly layout: StoryLayout;
    readonly milestones: readonly MarkedMilestone[];
    readonly pageHeight: number;
    readonly parts: StoryParts;
    readonly sections: readonly (SectionBox & { readonly id: string })[];
    readonly spans: readonly SceneSpan[];
}

interface StoryParts {
    readonly beats: readonly Beat[];
    readonly calm: readonly HTMLElement[];
    readonly digits: readonly HTMLElement[];
    readonly stages: ReadonlyMap<Scene, HTMLElement>;
    readonly stops: readonly number[];
    readonly trails: Readonly<Record<Trail, readonly HTMLElement[]>>;
    readonly verbs: readonly HTMLElement[];
    readonly wheels: readonly HTMLElement[];
    readonly words: readonly HTMLElement[];
}

export const ONE_COLUMN = '(width < 64rem)';

const READING_LINE = 0.4;
const TURN_INTERVAL_MS = 2300;
const STILL_TIME = 2;
const SECOND = 1000;
const MAX_STEP_SECONDS = 0.05;
const REST_DISTANCE = 0.3;
const DOT_RATE = 3;
const DOT_REST_DISTANCE = 0.0005;
const HALF_HEIGHT = 5;
const REST_YEARS = 0.04;
const REST_VERB = 0.01;
const DARK_LAYER = 0.05;
const CALM_EDGE = 32;
const EVEN_STOPS = [0, 1 / 3, 2 / 3, 1];
const STAGES = [
    [Scene.Cycle, 'cycle-stage'],
    [Scene.Horizons, 'horizons-stage'],
    [Scene.Lands, 'lands-stage'],
    [Scene.Plan, 'plan-stage'],
    [Scene.Welcome, 'hero-stage'],
] as const;
const FAR_LONGITUDE = 90;
const CENTRE: PointerPlace = { x: 0, y: 0 };
const LOGIN: Moment = { blend: 0, from: Scene.Login, to: Scene.Login };

export class StoryLoop {
    readonly #abort = new AbortController();
    #animation = 0;
    #field: null | PointField = null;
    #fieldSize = '';
    #gaze: Place = { latitude: 0, longitude: 20 };
    #hasNews = false;
    #isNarrow = false;
    #last = 0;
    #layer = 0;
    #layerLight = 0;
    #measures: Measures | null = null;
    readonly #observer: ResizeObserver;
    readonly #options: StoryOptions;
    #pointer: PointerPlace = CENTRE;
    #pointerGoal: PointerPlace = CENTRE;
    #pointerStrength = 0;
    readonly #root: HTMLElement;
    #read: null | number = null;
    #rush = 0;
    #scroll = 0;
    #tail = 1;
    readonly #start = performance.now();
    readonly #state: StoryState;
    #stopListening: (() => void) | null = null;
    readonly #themeObserver = new MutationObserver(() => {
        this.#field?.setLight(this.#isLight);
        this.#wake();
    });
    readonly #told = new Map<string, string>();
    #turn = 0;
    #turnedAt = 0;
    #turnShown = 0;
    #verb = 0;
    #years = 0;

    readonly #frame = (now: number): void => {
        this.#animation = 0;
        const seconds = Math.min(MAX_STEP_SECONDS, (now - this.#last) / SECOND);
        this.#last = now;
        this.#follow(seconds);
        const { isLoginOnly, isReduced } = this.#options;
        const measures = this.#measures;
        const moment = measures
            ? momentAt(measures.spans, this.#scroll)
            : LOGIN;
        const halfWidth = (HALF_HEIGHT * innerWidth) / innerHeight;
        const isMeasured = measures !== null && this.#field !== null;
        const calm = isMeasured ? calmPlaces(measures.parts.calm) : [];
        const stages = isMeasured
            ? stagesOf(measures.parts.stages, moment, halfWidth)
            : {};
        if (measures && !isLoginOnly) {
            const read = this.#dotPlace(measures, seconds);
            this.#read = read;
            this.#tell(measures, now, read);
        }
        if (isLoginOnly && this.#isNarrow) return;
        this.#field?.render({
            calm,
            gaze: this.#gaze,
            growth: growthAfter(this.#years),
            halfWidth,
            isLight: this.#isLight,
            isNarrow: this.#isNarrow,
            isReduced,
            layer: this.#layer,
            layerLight: this.#layerLight,
            moment,
            place: this.#state.current.place,
            pointer: this.#pointer,
            pointerStrength: this.#pointerStrength,
            seconds,
            side: this.#options.isRightToLeft ? -1 : 1,
            stages,
            time: isReduced
                ? STILL_TIME
                : (now - this.#start) / SECOND + STILL_TIME,
            turn: this.#turn,
        });
        const { isHeld } = this.#state.current;
        if (!isReduced || !isHeld || this.#hasNews) this.#wake();
    };

    constructor(root: HTMLElement, state: StoryState, options: StoryOptions) {
        this.#root = root;
        this.#state = state;
        this.#options = options;
        this.#observer = new ResizeObserver(() => {
            this.#resize();
        });
    }

    get #isLight(): boolean {
        return !document.documentElement.classList.contains('dark');
    }

    #all(name: string): HTMLElement[] {
        return [
            ...this.#root.querySelectorAll<HTMLElement>(
                `[data-story="${CSS.escape(name)}"]`,
            ),
        ];
    }

    #claim({ beats, words }: StoryParts, progress: number): void {
        if (!this.#isNews('claim', progress)) return;
        for (const [index, word] of words.entries()) {
            const beat = beats[index];
            if (!beat) continue;
            word.style.setProperty('--lit', progressIn(beat.lit, progress));
            if (!beat.struck) continue;
            phraseIn(word)?.style.setProperty(
                '--struck',
                progressIn(beat.struck, progress),
            );
        }
    }

    #dotPlace({ milestones, pageHeight }: Measures, seconds: number): number {
        const range = Math.max(1, pageHeight - innerHeight);
        const goal = trailPosition(clamp(this.#scroll / range), milestones);
        if (this.#read === null) return goal;
        const isThere =
            this.#options.isReduced ||
            Math.abs(goal - this.#read) < DOT_REST_DISTANCE;
        return isThere ? goal : approach(this.#read, goal, DOT_RATE, seconds);
    }

    #fitField(): void {
        const size = [innerWidth, innerHeight, devicePixelRatio] as const;
        if (!this.#field || this.#fieldSize === size.join(' ')) return;
        this.#fieldSize = size.join(' ');
        this.#field.resize(...size);
    }

    #follow(seconds: number): void {
        const { isReduced } = this.#options;
        const ease = (current: number, goal: number, rate: number) =>
            isReduced ? goal : approach(current, goal, rate, seconds);
        this.#scroll = ease(this.#scroll, scrollY, 8);
        const behind = (scrollY - this.#scroll) / innerHeight;
        this.#rush = isReduced ? 0 : ease(this.#rush, clamp(behind * 1.6), 7);
        if (Math.abs(this.#scroll - scrollY) < REST_DISTANCE) {
            this.#scroll = scrollY;
        }
        this.#tail = ease(this.#tail, scrollY < this.#scroll ? 0 : 1, 7);
        const { layer, place, turn } = this.#state.current;
        this.#layer =
            this.#layerLight < DARK_LAYER
                ? (layer ?? this.#layer)
                : ease(this.#layer, layer ?? this.#layer, 7);
        this.#layerLight = ease(this.#layerLight, layer === null ? 0 : 1, 7);
        this.#turn = ease(this.#turn, turn, 3.2);
        this.#pointer = isReduced
            ? CENTRE
            : {
                  x: ease(this.#pointer.x, this.#pointerGoal.x, 2.5),
                  y: ease(this.#pointer.y, this.#pointerGoal.y, 2.5),
              };
        this.#passVerbs(ease);
        this.#passYears(ease);
        const target = COUNTRY_PLACES[place];
        if (!target) return;
        const isFar =
            Math.abs(target.longitude - IRAN_CENTRE.longitude) > FAR_LONGITUDE;
        const longitude = isFar
            ? target.longitude + 38
            : mix(target.longitude, IRAN_CENTRE.longitude, 0.28);
        const latitude = isFar ? target.latitude : target.latitude * 0.55 + 12;
        const gaze = this.#gaze;
        const turnBy = ((longitude - gaze.longitude + 540) % 360) - 180;
        this.#gaze = {
            latitude: ease(gaze.latitude, latitude, 2.6),
            longitude: ease(gaze.longitude, gaze.longitude + turnBy, 2.6),
        };
    }

    #horizons({ digits: wheels, stops, trails }: StoryParts): void {
        const years = this.#years;
        this.#trail(trails, Trail.Horizons, valueAfter(years, stops));
        if (!this.#isNews('horizons', years)) return;
        const digits = yearDigits(this.#options.firstYear + years);
        for (const [index, wheel] of wheels.entries()) {
            wheel.style.setProperty('--digit', String(digits[index] ?? 0));
        }
        this.#state.update({ horizon: horizonsReached(years) });
    }

    #isNews(name: string, ...values: readonly number[]): boolean {
        const news = values.map((value) => value.toFixed(6)).join(' ');
        if (this.#told.get(name) === news) return false;
        this.#told.set(name, news);
        this.#hasNews = true;
        return true;
    }

    #measure(): Measures | null {
        const box = (name: string): null | SectionBox => {
            const [element] = this.#all(name);
            if (!element) return null;
            const bounds = element.getBoundingClientRect();
            return { height: bounds.height, top: bounds.top + scrollY };
        };
        const claim = box('claim');
        const closing = box('closing');
        const cycle = box('cycle');
        const horizons = box('horizons');
        const lands = box('lands');
        const plan = box('plan');
        const school = box('school');
        if (!claim || !closing || !cycle || !horizons || !lands || !school) {
            return null;
        }
        const layout = {
            claim,
            closing,
            cycle,
            horizons,
            lands,
            plan,
            school,
            viewport: innerHeight,
        };
        const pageHeight = document.documentElement.scrollHeight;
        const sections = this.#all('section').map((element) => {
            const { height, top } = element.getBoundingClientRect();
            return { height, id: element.id, top: top + scrollY };
        });
        return {
            layout,
            milestones: this.#milestones(sections, pageHeight),
            pageHeight,
            parts: this.#parts(),
            sections,
            spans: sceneSpans(layout),
        };
    }

    #milestones(
        sections: Measures['sections'],
        pageHeight: number,
    ): MarkedMilestone[] {
        const [line] = this.#all(Trail.Read);
        if (!line) return [];
        const track = line.getBoundingClientRect();
        return this.#all('milestone').flatMap((mark) => {
            const { left, width } = mark.getBoundingClientRect();
            const section = sections.find(({ id }) => id === mark.dataset.for);
            if (section === undefined || width === 0) return [];
            const across = (left + width / 2 - track.left) / track.width;
            return {
                at: this.#options.isRightToLeft ? 1 - across : across,
                mark,
                read: clamp(
                    (section.top +
                        section.height / 2 -
                        innerHeight * READING_LINE) /
                        Math.max(1, pageHeight - innerHeight),
                ),
            };
        });
    }

    #parts(): StoryParts {
        const words = this.#all('word');
        return {
            beats: claimBeats(words.map((word) => phraseIn(word) !== null)),
            calm: this.#all('calm'),
            digits: this.#all('digit'),
            stages: new Map(
                STAGES.flatMap(([scene, name]) =>
                    this.#all(name).map((element) => [scene, element] as const),
                ),
            ),
            stops: this.#stops(),
            trails: {
                [Trail.Horizons]: this.#all(Trail.Horizons),
                [Trail.Lands]: this.#all(Trail.Lands),
                [Trail.Read]: this.#all(Trail.Read),
            },
            verbs: this.#all('verb'),
            wheels: this.#all('verbs'),
            words,
        };
    }

    #passVerbs(
        ease: (current: number, goal: number, rate: number) => number,
    ): void {
        if (!this.#measures) return;
        const { layout, parts } = this.#measures;
        const goal = verbAt(
            stageProgress(layout.school, layout.viewport, this.#scroll),
            parts.verbs.length,
        );
        const verb = ease(this.#verb, goal, 9);
        this.#verb = Math.abs(goal - verb) < REST_VERB ? goal : verb;
    }

    #passYears(
        ease: (current: number, goal: number, rate: number) => number,
    ): void {
        if (!this.#measures) return;
        const { horizons, viewport } = this.#measures.layout;
        const goal = wholeYearsAt(
            stageProgress(horizons, viewport, this.#scroll),
        );
        const years = ease(this.#years, goal, 9);
        this.#years = Math.abs(goal - years) < REST_YEARS ? goal : years;
    }

    async #remeasureWithFonts(): Promise<void> {
        await document.fonts.ready;
        if (!this.#abort.signal.aborted) this.#resize();
    }

    #resize(): void {
        this.#isNarrow = matchMedia(ONE_COLUMN).matches;
        this.#told.clear();
        this.#measures = this.#measure();
        this.#fitField();
        this.#wake();
    }

    #school({ verbs, wheels }: StoryParts): void {
        const at = this.#verb;
        if (!this.#isNews('school', at)) return;
        for (const roll of wheels) {
            roll.style.setProperty('--at', String(at));
            roll.style.setProperty(
                '--along',
                String(at / Math.max(1, verbs.length - 1)),
            );
        }
        for (const [index, verb] of verbs.entries()) {
            const distance = Math.abs(index - at);
            verb.style.setProperty('--lit', String(clamp(1 - distance * 1.15)));
        }
    }

    #stops(): readonly number[] {
        const [line] = this.#all(Trail.Horizons);
        const labels = this.#all('horizon-stop');
        if (!line || labels.length !== EVEN_STOPS.length) return EVEN_STOPS;
        const { left, width } = line.getBoundingClientRect();
        if (width === 0) return EVEN_STOPS;
        return labels.map((label) => {
            const box = label.getBoundingClientRect();
            const across = (box.left + box.width / 2 - left) / width;
            return this.#options.isRightToLeft ? 1 - across : across;
        });
    }

    #tell(
        { layout, milestones, parts, sections }: Measures,
        now: number,
        read: number,
    ): void {
        this.#hasNews = false;
        const { viewport } = layout;
        const progressOf = (box: SectionBox) =>
            stageProgress(box, viewport, this.#scroll);
        this.#trail(parts.trails, Trail.Read, read);
        for (const milestone of milestones) {
            milestone.mark.toggleAttribute(
                'data-reached',
                read >= milestone.at,
            );
        }
        this.#claim(parts, progressOf(layout.claim));
        this.#school(parts);
        this.#horizons(parts);
        const reading = this.#scroll + viewport * READING_LINE;
        const current = sections.findLast(({ top }) => reading >= top);
        const visited = clamp(progressOf(layout.lands) * 1.04 - 0.02);
        this.#trail(
            parts.trails,
            Trail.Lands,
            (visited * (COUNTRY_PLACES.length - 1) + 0.5) /
                COUNTRY_PLACES.length,
        );
        this.#state.update({
            place: Math.round(visited * (COUNTRY_PLACES.length - 1)),
            section: current?.id ?? '',
        });
        const { cycle } = layout;
        const isCycleNear =
            this.#scroll > cycle.top - viewport / 2 &&
            this.#scroll < cycle.top + cycle.height;
        this.#turnCycle(isCycleNear, now);
    }

    #trail(trails: StoryParts['trails'], name: Trail, progress: number): void {
        if (!this.#isNews(name, progress, this.#rush, this.#tail)) return;
        const named = trails[name];
        for (const trail of named) {
            trail.style.setProperty('--at', String(progress));
            trail.style.setProperty('--rush', String(this.#rush));
            trail.style.setProperty('--tail', String(this.#tail));
        }
    }

    #turnCycle(isNear: boolean, now: number): void {
        const { isHeld, turn } = this.#state.current;
        if (!isNear || isHeld || turn !== this.#turnShown) {
            this.#turnShown = turn;
            this.#turnedAt = now;
            return;
        }
        if (now - this.#turnedAt <= TURN_INTERVAL_MS) return;
        this.#turnShown = turn + 1;
        this.#turnedAt = now;
        this.#state.update({ turn: turn + 1 });
    }

    #wake(): void {
        if (this.#animation !== 0 || this.#abort.signal.aborted) return;
        this.#animation = requestAnimationFrame(this.#frame);
    }

    start(): void {
        const { signal } = this.#abort;
        this.#scroll = scrollY;
        this.#observer.observe(this.#root);
        void this.#remeasureWithFonts();
        this.#themeObserver.observe(document.documentElement, {
            attributeFilter: ['class'],
        });
        this.#stopListening = this.#state.subscribe(() => {
            this.#wake();
        });
        addEventListener(
            'scroll',
            () => {
                this.#wake();
            },
            { passive: true, signal },
        );
        addEventListener(
            'resize',
            () => {
                this.#resize();
            },
            { signal },
        );
        addEventListener(
            'pointermove',
            ({ clientX, clientY, pointerType }) => {
                this.#pointerGoal = {
                    x: (clientX / innerWidth) * 2 - 1,
                    y: (clientY / innerHeight) * 2 - 1,
                };
                this.#pointerStrength =
                    pointerType === 'mouse' && !this.#options.isReduced ? 1 : 0;
            },
            { passive: true, signal },
        );
        this.#resize();
    }

    stop(): void {
        cancelAnimationFrame(this.#animation);
        this.#abort.abort();
        this.#stopListening?.();
        this.#observer.disconnect();
        this.#themeObserver.disconnect();
        this.#field?.dispose();
        this.#field = null;
    }

    use(field: PointField): void {
        field.setLight(this.#isLight);
        this.#field = field;
        this.#fieldSize = '';
        this.#fitField();
        this.#wake();
    }
}

function calmPlaces(elements: readonly HTMLElement[]): CalmPlace[] {
    return elements
        .map((element) => {
            const { bottom, left, right, top } =
                element.getBoundingClientRect();
            const edge = Number(element.dataset.edge ?? CALM_EDGE);
            return { bottom, edge, left, right, top };
        })
        .filter(
            ({ bottom, edge, top }) =>
                bottom > top && bottom > -edge && top < innerHeight + edge,
        );
}

function phraseIn(word: HTMLElement): HTMLElement | null {
    return word.querySelector<HTMLElement>('[data-story="struck"]');
}

function progressIn({ end, start }: Period, progress: number): string {
    return String(smooth(start, end, progress));
}

function stagesOf(
    elements: StoryParts['stages'],
    { from, to }: Moment,
    halfWidth: number,
): Partial<Record<Scene, Stage>> {
    const { clientWidth } = document.documentElement;
    const scale = (2 * HALF_HEIGHT) / innerHeight;
    const stages: Partial<Record<Scene, Stage>> = {};
    const scenes = new Set([from, to]);
    for (const scene of scenes) {
        const box = elements.get(scene)?.getBoundingClientRect();
        if (!box) continue;
        stages[scene] = {
            height: box.height * scale,
            width: box.width * scale,
            x: (((box.left + box.width / 2) / clientWidth) * 2 - 1) * halfWidth,
            y: HALF_HEIGHT - (box.top + box.height / 2) * scale,
        };
    }
    return stages;
}

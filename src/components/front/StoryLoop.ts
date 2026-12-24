import type { PointField } from '~/components/front/scene/PointField';
import type { PointerPlace } from '~/components/front/scene/poses';
import type { StoryState } from '~/components/front/StoryState';

import { COUNTRY_PLACES } from '~/components/front/countries';
import { type Milestone, trailPosition } from '~/components/front/milestones';
import { approach, clamp, mix, smooth } from '~/components/front/scene/easing';
import { IRAN_CENTRE, type Place } from '~/components/front/scene/geography';
import {
    horizonSteps,
    type Moment,
    momentAt,
    Scene,
    type SceneSpan,
    sceneSpans,
    type SectionBox,
    stageProgress,
    type StoryLayout,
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
    readonly heroEnd: number;
    readonly layout: StoryLayout;
    readonly milestones: readonly MarkedMilestone[];
    readonly pageHeight: number;
    readonly parts: StoryParts;
    readonly sections: readonly (SectionBox & { readonly id: string })[];
    readonly spans: readonly SceneSpan[];
}

interface StoryParts {
    readonly digits: readonly HTMLElement[];
    readonly phrases: readonly HTMLElement[];
    readonly trails: Readonly<Record<Trail, readonly HTMLElement[]>>;
    readonly verbs: readonly HTMLElement[];
    readonly wheels: readonly HTMLElement[];
    readonly words: readonly HTMLElement[];
}

const ONE_COLUMN = '(width < 64rem)';
const READING_LINE = 0.4;
const TURN_INTERVAL_MS = 2300;
const STILL_TIME = 2;
const SECOND = 1000;
const MAX_STEP_SECONDS = 0.05;
const REST_DISTANCE = 0.3;
const HALF_HEIGHT = 5;
const FAR_LONGITUDE = 90;
const CENTRE: PointerPlace = { x: 0, y: 0 };
const LOGIN: Moment = { blend: 0, from: Scene.Login, to: Scene.Login };

export class StoryLoop {
    readonly #abort = new AbortController();
    #animation = 0;
    #field: null | PointField = null;
    #gaze: Place = { latitude: 0, longitude: 20 };
    #isNarrow = false;
    #last = 0;
    #layer = 0;
    #measures: Measures | null = null;
    readonly #observer: ResizeObserver;
    readonly #options: StoryOptions;
    #pointer: PointerPlace = CENTRE;
    #pointerGoal: PointerPlace = CENTRE;
    #pointerStrength = 0;
    readonly #root: HTMLElement;
    #rush = 0;
    #scroll = 0;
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

    readonly #frame = (now: number): void => {
        this.#animation = 0;
        const seconds = Math.min(MAX_STEP_SECONDS, (now - this.#last) / SECOND);
        this.#last = now;
        this.#follow(seconds);
        const { isLoginOnly, isReduced } = this.#options;
        const measures = this.#measures;
        if (measures && !isLoginOnly) this.#tell(measures, now);
        if (isLoginOnly && this.#isNarrow) return;
        const moment = measures
            ? momentAt(measures.spans, this.#scroll)
            : LOGIN;
        const isCycleSeen =
            moment.from === Scene.Cycle || moment.to === Scene.Cycle;
        this.#field?.render({
            cycleBox: isCycleSeen ? this.#stageBox('cycle-stage') : null,
            gaze: this.#gaze,
            growth: measures ? this.#growth(measures) : 0,
            halfWidth: (HALF_HEIGHT * innerWidth) / innerHeight,
            heroEnd: measures?.heroEnd ?? 0,
            isLight: this.#isLight,
            isNarrow: this.#isNarrow,
            isReduced,
            layer: this.#layer,
            moment,
            place: this.#state.current.place,
            pointer: this.#pointer,
            pointerStrength: this.#pointerStrength,
            seconds,
            side: this.#options.isRightToLeft ? -1 : 1,
            time: isReduced
                ? STILL_TIME
                : (now - this.#start) / SECOND + STILL_TIME,
            turn: this.#turn,
        });
        if (!isReduced || !this.#state.current.isHeld) this.#wake();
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

    #claim({ phrases, words }: StoryParts, progress: number): void {
        if (!this.#isNews('claim', progress)) return;
        for (const [index, word] of words.entries()) {
            const start = (index / words.length) * 0.7;
            word.style.setProperty(
                '--lit',
                String(smooth(start, start + 0.1, progress + 0.1)),
            );
        }
        for (const [index, phrase] of phrases.entries()) {
            const start = 0.3 + index * 0.07;
            phrase.style.setProperty(
                '--struck',
                String(smooth(start, start + 0.1, progress)),
            );
        }
    }

    #follow(seconds: number): void {
        const { isReduced } = this.#options;
        const ease = (current: number, goal: number, rate: number) =>
            isReduced ? goal : approach(current, goal, rate, seconds);
        this.#scroll = ease(this.#scroll, scrollY, 8);
        const behind = Math.abs(scrollY - this.#scroll) / innerHeight;
        this.#rush = isReduced ? 0 : ease(this.#rush, clamp(behind * 1.6), 7);
        if (Math.abs(this.#scroll - scrollY) < REST_DISTANCE) {
            this.#scroll = scrollY;
        }
        const { layer, place, turn } = this.#state.current;
        this.#layer = ease(this.#layer, layer, 7);
        this.#turn = ease(this.#turn, turn, 3.2);
        this.#pointer = isReduced
            ? CENTRE
            : {
                  x: ease(this.#pointer.x, this.#pointerGoal.x, 2.5),
                  y: ease(this.#pointer.y, this.#pointerGoal.y, 2.5),
              };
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

    #growth({ layout }: Measures): number {
        return horizonSteps(
            stageProgress(layout.horizons, layout.viewport, this.#scroll),
        ).growth;
    }

    #horizons({ digits: wheels, trails }: StoryParts, progress: number): void {
        const { progress: line, years } = horizonSteps(progress);
        this.#trail(trails, Trail.Horizons, line);
        if (!this.#isNews('horizons', progress)) return;
        const digits = yearDigits(this.#options.firstYear + years);
        for (const [index, wheel] of wheels.entries()) {
            wheel.style.setProperty('--digit', String(digits[index] ?? 0));
        }
        this.#state.update({
            horizon: [0.2, 0.5, 0.83].filter((mark) => progress > mark).length,
        });
    }

    #isNews(name: string, ...values: readonly number[]): boolean {
        const news = values.map((value) => value.toFixed(6)).join(' ');
        if (this.#told.get(name) === news) return false;
        this.#told.set(name, news);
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
        const hero = box('hero-end');
        const pageHeight = document.documentElement.scrollHeight;
        const sections = this.#all('section').map((element) => ({
            height: element.offsetHeight,
            id: element.id,
            top: element.getBoundingClientRect().top + scrollY,
        }));
        return {
            heroEnd: hero ? (hero.top + hero.height) / innerHeight : 0,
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
        const { clientWidth } = document.documentElement;
        return this.#all('milestone').flatMap((mark) => {
            const { left, width } = mark.getBoundingClientRect();
            const section = sections.find(({ id }) => id === mark.dataset.for);
            if (section === undefined || width === 0) return [];
            const across = (left + width / 2) / clientWidth;
            return {
                at: this.#options.isRightToLeft ? 1 - across : across,
                mark,
                read: clamp(
                    (section.top - innerHeight * READING_LINE) /
                        Math.max(1, pageHeight - innerHeight),
                ),
            };
        });
    }

    #parts(): StoryParts {
        return {
            digits: this.#all('digit'),
            phrases: this.#all('struck'),
            trails: {
                [Trail.Horizons]: this.#all(Trail.Horizons),
                [Trail.Lands]: this.#all(Trail.Lands),
                [Trail.Read]: this.#all(Trail.Read),
            },
            verbs: this.#all('verb'),
            wheels: this.#all('verbs'),
            words: this.#all('word'),
        };
    }

    async #remeasureWithFonts(): Promise<void> {
        await document.fonts.ready;
        if (!this.#abort.signal.aborted) this.#resize();
    }

    #resize(): void {
        this.#isNarrow = matchMedia(ONE_COLUMN).matches;
        this.#told.clear();
        this.#measures = this.#measure();
        this.#field?.resize(innerWidth, innerHeight, devicePixelRatio);
        this.#wake();
    }

    #school({ verbs, wheels }: StoryParts, progress: number): void {
        if (!this.#isNews('school', progress)) return;
        const position =
            clamp(progress * 1.08 - 0.04) * Math.max(0, verbs.length - 1);
        const nearest = Math.round(position);
        const offset = position - nearest;
        const settled =
            nearest + (Math.sign(offset) * (Math.abs(offset) * 2) ** 2.6) / 2;
        for (const roll of wheels) {
            roll.style.setProperty('--at', String(settled));
        }
        for (const [index, verb] of verbs.entries()) {
            const distance = Math.abs(index - settled);
            verb.style.setProperty('--lit', String(clamp(1 - distance * 1.15)));
        }
    }

    #stageBox(name: string): null | { centre: number; height: number } {
        const [stage] = this.#all(name);
        if (!stage) return null;
        const { height, top } = stage.getBoundingClientRect();
        return {
            centre: (top + height / 2) / innerHeight,
            height: height / innerHeight,
        };
    }

    #tell(
        { layout, milestones, pageHeight, parts, sections }: Measures,
        now: number,
    ): void {
        const { viewport } = layout;
        const progressOf = (box: SectionBox) =>
            stageProgress(box, viewport, this.#scroll);
        const read = clamp(this.#scroll / Math.max(1, pageHeight - viewport));
        this.#trail(parts.trails, Trail.Read, trailPosition(read, milestones));
        for (const milestone of milestones) {
            milestone.mark.toggleAttribute(
                'data-reached',
                read >= milestone.read,
            );
        }
        this.#claim(parts, progressOf(layout.claim));
        this.#school(parts, progressOf(layout.school));
        this.#horizons(parts, progressOf(layout.horizons));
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
        if (!this.#isNews(name, progress, this.#rush)) return;
        const named = trails[name];
        for (const trail of named) {
            trail.style.setProperty('--at', String(progress));
            trail.style.setProperty('--rush', String(this.#rush));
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
        field.resize(innerWidth, innerHeight, devicePixelRatio);
        field.prepare();
        this.#field = field;
        this.#wake();
    }
}

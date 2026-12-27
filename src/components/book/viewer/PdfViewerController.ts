import {
    type ClientPoint,
    type HitMark,
    type OpenedDocument,
    type PageWindows,
    type PdfEngine,
    type PdfStage,
    type ThumbnailTask,
    type ViewerState,
    ViewerStatus,
    type ViewerTarget,
    ViewMode,
    type ViewSettings,
    type Zoom,
} from '~/components/book/viewer/types';
import { WindowedStage } from '~/components/book/viewer/WindowedStage';
import {
    clampScale,
    DEFAULT_ZOOM,
    limitScale,
    stepZoom,
} from '~/components/book/viewer/zoom';
import { failureOf } from '~/lib/request/requestFailure';

export const DEFAULT_VIEW_SETTINGS: ViewSettings = {
    dimmed: false,
    mode: ViewMode.Continuous,
    zoom: DEFAULT_ZOOM,
};

export const INITIAL_VIEWER_STATE: ViewerState = {
    dimmed: DEFAULT_VIEW_SETTINGS.dimmed,
    failure: null,
    firstPage: 1,
    mode: DEFAULT_VIEW_SETTINGS.mode,
    page: 1,
    pageAspect: Math.SQRT2,
    pageCount: 0,
    reloading: false,
    scale: 1,
    source: null,
    status: ViewerStatus.Idle,
    zoom: DEFAULT_VIEW_SETTINGS.zoom,
};

const PINCH_EPSILON = 0.0001;

const IDLE_THUMBNAIL: ThumbnailTask = {
    cancel: ignore,
    promise: Promise.resolve(),
};

interface OpenedStage {
    readonly destination: ViewerTarget;
    readonly document: OpenedDocument;
    readonly first: number;
    readonly last: null | number;
    readonly previous: null | PdfStage;
    readonly source: string;
    readonly target: null | ViewerTarget;
}

export class PdfViewerController {
    #again: (() => Promise<void>) | null = null;

    readonly #askListeners = new Set<(page: number) => void>();

    readonly #engine: PdfEngine;

    #front: null | PdfStage = null;

    #generation = 0;

    readonly #host: HTMLElement;

    #isDestroyed = false;

    readonly #jumpListeners = new Set<(from: ViewerTarget) => void>();
    readonly #listeners = new Set<() => void>();

    #opening: null | PdfStage = null;

    #pendingTarget: null | ViewerTarget = null;

    #state: ViewerState;

    #windowLast: null | number = null;
    #windows: null | PageWindows = null;

    getState = (): ViewerState => this.#state;

    onAskAgain = (listener: (page: number) => void): (() => void) => {
        this.#askListeners.add(listener);
        return () => {
            this.#askListeners.delete(listener);
        };
    };

    onJump = (listener: (from: ViewerTarget) => void): (() => void) => {
        this.#jumpListeners.add(listener);
        return () => {
            this.#jumpListeners.delete(listener);
        };
    };

    subscribe = (listener: () => void): (() => void) => {
        this.#listeners.add(listener);
        return () => {
            this.#listeners.delete(listener);
        };
    };

    constructor(
        host: HTMLElement,
        engine: PdfEngine,
        settings: ViewSettings = DEFAULT_VIEW_SETTINGS,
    ) {
        this.#host = host;
        this.#engine = engine;
        this.#state = {
            ...INITIAL_VIEWER_STATE,
            ...settings,
        };
    }

    get #lastPage(): number {
        return this.#state.firstPage + Math.max(1, this.#state.pageCount) - 1;
    }

    get #settings(): ViewSettings {
        const { dimmed, mode, zoom } = this.#state;
        return { dimmed, mode, zoom };
    }

    #closeOpening(): void {
        this.#opening?.destroy();
        this.#opening = null;
    }

    async #display(
        source: string,
        target: null | ViewerTarget,
        first: number,
        last: null | number,
    ): Promise<void> {
        if (this.#isDestroyed) return;
        this.#again = null;
        this.#closeOpening();
        if (
            this.#front &&
            source === this.#state.source &&
            first === this.#state.firstPage &&
            last === this.#windowLast
        ) {
            this.#generation += 1;
            this.#update({ failure: null, reloading: false });
            if (target) this.show(target);
            return;
        }
        this.#generation += 1;
        const generation = this.#generation;
        const previous = this.#front;
        const destination = target ?? previous?.location() ?? { page: first };
        this.#update({
            failure: null,
            ...(previous
                ? { reloading: true }
                : { page: destination.page, status: ViewerStatus.Loading }),
        });
        const stage = new WindowedStage(
            this.#engine.createStage(this.#host),
            first,
            last,
        );
        this.#opening = stage;
        try {
            const document = await stage.open(
                source,
                destination,
                this.#settings,
            );
            if (generation !== this.#generation) {
                stage.destroy();
                return;
            }
            this.#opening = null;
            this.#present(stage, {
                destination,
                document,
                first,
                last,
                previous,
                source,
                target,
            });
        } catch (error) {
            stage.destroy();
            if (this.#opening === stage) this.#opening = null;
            if (generation !== this.#generation) return;
            this.#again = () => this.#display(source, target, first, last);
            this.#update({
                failure: failureOf(error),
                ...(previous
                    ? { reloading: false }
                    : { status: ViewerStatus.Failed }),
            });
        }
    }

    #present(stage: PdfStage, opened: OpenedStage): void {
        const { destination, document, first, last, previous, source, target } =
            opened;
        this.#windowLast = last;
        const latest =
            this.#pendingTarget ??
            (target === null ? previous?.location() : null);
        this.#pendingTarget = null;
        let page = clampPage(destination.page, first, document.pageCount);
        if (latest && !isSameTarget(latest, destination)) {
            page = clampPage(latest.page, first, document.pageCount);
            stage.goTo({ ...latest, page });
        } else if (page !== destination.page) {
            stage.goTo({ page });
        }
        stage.onPageChange((current) => {
            if (this.#front === stage) this.#update({ page: current });
        });
        stage.onScaleChange((scale) => {
            if (this.#front === stage) this.#update({ scale });
        });
        stage.show();
        this.#front = stage;
        previous?.destroy();
        this.#update({
            failure: null,
            firstPage: first,
            page,
            pageAspect: document.pageAspect,
            pageCount: document.pageCount,
            reloading: false,
            scale: document.scale,
            source,
            status: ViewerStatus.Ready,
        });
    }

    #move(front: PdfStage, target: ViewerTarget): ViewerTarget {
        const page = clampPage(
            target.page,
            this.#state.firstPage,
            this.#state.pageCount,
        );
        const destination = { ...target, page };
        front.goTo(destination);
        this.#update({ page });
        return destination;
    }

    #travel(front: PdfStage, target: ViewerTarget): ViewerTarget {
        if (this.#isInWindow(target.page)) return this.#move(front, target);
        const window = this.#windows?.(target.page) ?? null;
        if (!window) return this.#move(front, target);
        void this.#display(window.source, target, window.first, window.last);
        return target;
    }

    #isInWindow(page: number): boolean {
        return page >= this.#state.firstPage && page <= this.#lastPage;
    }

    #leave(page: number): void {
        const window = this.#windows?.(page) ?? null;
        if (window) {
            void this.#display(
                window.source,
                { page },
                window.first,
                window.last,
            );
        }
    }

    #update(change: Partial<ViewerState>): void {
        if (this.#isDestroyed) return;
        const next = { ...this.#state, ...change };
        if (isSameState(next, this.#state)) return;
        this.#state = next;
        for (const listener of this.#listeners) listener();
    }

    #wait(target: ViewerTarget): void {
        this.#pendingTarget = target;
        this.#update({ page: target.page });
    }

    askAgain(page: number): void {
        for (const listener of this.#askListeners) listener(page);
    }

    destroy(): void {
        this.#isDestroyed = true;
        this.#generation += 1;
        this.#closeOpening();
        this.#front?.destroy();
        this.#front = null;
        this.#askListeners.clear();
        this.#jumpListeners.clear();
        this.#listeners.clear();
    }

    goTo(target: ViewerTarget): void {
        const front = this.#front;
        if (!front) {
            this.#wait(target);
            return;
        }
        const here = front.location();
        const destination = this.#travel(front, target);
        if (isSameTarget(here, destination)) return;
        for (const listener of this.#jumpListeners) listener(here);
    }

    show(target: ViewerTarget): void {
        const front = this.#front;
        if (!front) {
            this.#wait(target);
            return;
        }
        this.#travel(front, target);
    }

    load(
        source: string,
        target: ViewerTarget,
        first = 1,
        last: null | number = null,
    ): Promise<void> {
        return this.#display(source, target, first, last);
    }

    location(): ViewerTarget {
        return this.#front?.location() ?? { page: this.#state.page };
    }

    mark(hit: HitMark | null): void {
        this.#front?.mark(hit);
    }

    next(): void {
        if (!this.#front) return;
        if (this.#state.page < this.#lastPage) this.#front.step(1);
        else this.#leave(this.#state.page + 1);
    }

    pinch(factor: number, origin: ClientPoint | null): void {
        const front = this.#front;
        if (!front) return;
        const { scale } = this.#state;
        const target = limitScale(scale * factor);
        if (Math.abs(target - scale) < PINCH_EPSILON) return;
        this.#update({ zoom: target });
        front.zoomBy(target / scale, origin);
    }

    previous(): void {
        if (!this.#front) return;
        if (this.#state.page > this.#state.firstPage) this.#front.step(-1);
        else this.#leave(this.#state.page - 1);
    }

    reloadKeepingPosition(
        source: string,
        first = 1,
        last: null | number = null,
    ): Promise<void> {
        return this.#display(source, null, first, last);
    }

    renderThumbnail(
        page: number,
        canvas: HTMLCanvasElement,
        cssWidth: number,
    ): ThumbnailTask {
        return this.#isInWindow(page)
            ? (this.#front?.renderThumbnail(page, canvas, cssWidth) ??
                  IDLE_THUMBNAIL)
            : IDLE_THUMBNAIL;
    }

    resetZoom(): void {
        this.setZoom(DEFAULT_ZOOM);
    }

    retry(): Promise<void> {
        return this.#again?.() ?? Promise.resolve();
    }

    setDimmed(isDimmed: boolean): void {
        this.#update({ dimmed: isDimmed });
        this.#front?.apply(this.#settings);
    }

    setWindows(windows: null | PageWindows): void {
        this.#windows = windows;
    }

    setMode(mode: ViewMode): void {
        this.#update({ mode });
        this.#front?.apply(this.#settings);
    }

    setZoom(zoom: Zoom): void {
        this.#update({
            zoom: typeof zoom === 'number' ? clampScale(zoom) : zoom,
        });
        this.#front?.apply(this.#settings);
    }

    zoomIn(): void {
        this.setZoom(stepZoom(this.#state.scale, 1));
    }

    zoomOut(): void {
        this.setZoom(stepZoom(this.#state.scale, -1));
    }
}

function clampPage(page: number, first: number, pageCount: number): number {
    const last = first + Math.max(1, pageCount) - 1;
    return Math.min(Math.max(first, Math.trunc(page)), last);
}

function ignore(): void {
    return;
}

function isSameState(a: ViewerState, b: ViewerState): boolean {
    return (
        a.dimmed === b.dimmed &&
        a.failure === b.failure &&
        a.firstPage === b.firstPage &&
        a.mode === b.mode &&
        a.page === b.page &&
        a.pageAspect === b.pageAspect &&
        a.pageCount === b.pageCount &&
        a.reloading === b.reloading &&
        a.scale === b.scale &&
        a.source === b.source &&
        a.status === b.status &&
        a.zoom === b.zoom
    );
}

function isSameTarget(a: ViewerTarget, b: ViewerTarget): boolean {
    return a.page === b.page && a.top === b.top;
}

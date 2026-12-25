import type { PageSpan } from '~/lib/book/snapshot';
import type { RequestFailure } from '~/lib/request/requestFailure';

export enum ViewerStatus {
    Failed = 'failed',
    Idle = 'idle',
    Loading = 'loading',
    Ready = 'ready',
}

export enum ViewMode {
    Continuous = 'continuous',
    SinglePage = 'single-page',
    Spread = 'spread',
}

export enum ZoomPreset {
    Auto = 'auto',
    PageFit = 'page-fit',
    PageWidth = 'page-width',
}

export interface ClientPoint {
    readonly x: number;
    readonly y: number;
}

export interface HitMark {
    readonly lines: readonly number[];
    readonly order: number;
    readonly page: number;
}

export interface OpenedDocument {
    readonly pageAspect: number;
    readonly pageCount: number;
    readonly scale: number;
}

export type PageWindows = (page: number) => null | PageWindow;

export interface PdfEngine {
    createStage(host: HTMLElement): PdfStage;
}

export interface PdfStage {
    apply(settings: ViewSettings): void;
    destroy(): void;
    goTo(target: ViewerTarget): void;
    location(): ViewerTarget;
    mark(hit: HitMark | null): void;
    onPageChange(listener: (page: number) => void): void;
    onScaleChange(listener: (scale: number) => void): void;
    open(
        source: string,
        target: ViewerTarget,
        settings: ViewSettings,
        pages: null | PageSpan,
    ): Promise<OpenedDocument>;
    renderThumbnail(
        page: number,
        canvas: HTMLCanvasElement,
        cssWidth: number,
    ): ThumbnailTask;
    show(): void;
    step(direction: -1 | 1): void;
    zoomBy(factor: number, origin: ClientPoint | null): void;
}

export interface ThumbnailTask {
    cancel(): void;
    readonly promise: Promise<void>;
}

export interface ViewerState {
    readonly dimmed: boolean;
    readonly failure: null | RequestFailure;
    readonly firstPage: number;
    readonly mode: ViewMode;
    readonly page: number;
    readonly pageAspect: number;
    readonly pageCount: number;
    readonly reloading: boolean;
    readonly scale: number;
    readonly source: null | string;
    readonly status: ViewerStatus;
    readonly zoom: Zoom;
}

export interface ViewerTarget {
    readonly left?: number;
    readonly page: number;
    readonly top?: number;
}

export interface ViewSettings {
    readonly dimmed: boolean;
    readonly mode: ViewMode;
    readonly zoom: Zoom;
}

export type Zoom = number | ZoomPreset;

interface PageWindow {
    readonly first: number;
    readonly last: null | number;
    readonly source: string;
}

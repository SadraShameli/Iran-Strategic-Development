import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PdfViewerController } from '~/components/book/viewer/PdfViewerController';
import {
    type ClientPoint,
    type HitMark,
    type OpenedDocument,
    type PdfEngine,
    type PdfStage,
    type ThumbnailTask,
    ViewerStatus,
    type ViewerTarget,
    ViewMode,
    type ViewSettings,
    ZoomPreset,
} from '~/components/book/viewer/types';
import type { PageSpan } from '~/lib/book/snapshot';
import { FailureKind, RequestError } from '~/lib/request/requestFailure';

class FakeEngine implements PdfEngine {
    readonly stages: FakeStage[] = [];

    createStage(): PdfStage {
        const stage = new FakeStage();
        this.stages.push(stage);
        return stage;
    }

    stage(index: number): FakeStage {
        const stage = this.stages.at(index);
        if (!stage) throw new Error(`no stage ${index}`);
        return stage;
    }
}

class FakeStage implements PdfStage {
    #opening: null | PromiseWithResolvers<OpenedDocument> = null;
    #pageListener: ((page: number) => void) | null = null;
    #scaleListener: ((scale: number) => void) | null = null;
    readonly applied: ViewSettings[] = [];
    readonly gone: ViewerTarget[] = [];
    readonly marked: (HitMark | null)[] = [];
    here: ViewerTarget = { page: 1 };
    isDestroyed = false;
    isShown = false;
    opened: null | {
        pages: null | PageSpan;
        settings: ViewSettings;
        source: string;
        target: ViewerTarget;
    } = null;
    readonly steps: number[] = [];
    readonly thumbnails: { page: number; width: number }[] = [];
    readonly zooms: { factor: number; origin: ClientPoint | null }[] = [];

    apply(settings: ViewSettings): void {
        this.applied.push(settings);
    }

    destroy(): void {
        this.isDestroyed = true;
        this.#opening?.reject(new Error('Transport destroyed'));
    }

    emitPage(page: number): void {
        this.here = { page };
        this.#pageListener?.(page);
    }

    emitScale(scale: number): void {
        this.#scaleListener?.(scale);
    }

    fail(reason: Error | string): void {
        this.#opening?.reject(
            typeof reason === 'string' ? new Error(reason) : reason,
        );
    }

    finish(
        pageCount: number,
        {
            pageAspect = 1.5,
            scale = 1,
        }: { pageAspect?: number; scale?: number } = {},
    ): void {
        this.#opening?.resolve({ pageAspect, pageCount, scale });
    }

    goTo(target: ViewerTarget): void {
        this.gone.push(target);
        this.here = target;
    }

    location(): ViewerTarget {
        return this.here;
    }

    mark(hit: HitMark | null): void {
        this.marked.push(hit);
    }

    onPageChange(listener: (page: number) => void): void {
        this.#pageListener = listener;
    }

    onScaleChange(listener: (scale: number) => void): void {
        this.#scaleListener = listener;
    }

    open(
        source: string,
        target: ViewerTarget,
        settings: ViewSettings,
        pages: null | PageSpan,
    ): Promise<OpenedDocument> {
        this.opened = { pages, settings, source, target };
        this.here = target;
        this.#opening = Promise.withResolvers<OpenedDocument>();
        return this.#opening.promise;
    }

    renderThumbnail(
        page: number,
        _canvas: HTMLCanvasElement,
        width: number,
    ): ThumbnailTask {
        this.thumbnails.push({ page, width });
        return { cancel: ignore, promise: Promise.resolve() };
    }

    show(): void {
        this.isShown = true;
    }

    step(direction: -1 | 1): void {
        this.steps.push(direction);
    }

    zoomBy(factor: number, origin: ClientPoint | null): void {
        this.zooms.push({ factor, origin });
    }
}

const HOST = {} as HTMLElement;
const CANVAS = {} as HTMLCanvasElement;

function ignore(): void {
    return;
}

async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('PdfViewerController', () => {
    let engine: FakeEngine;
    let controller: PdfViewerController;

    beforeEach(() => {
        engine = new FakeEngine();
        controller = new PdfViewerController(HOST, engine);
    });

    it('starts idle with no document', () => {
        expect(controller.getState()).toEqual({
            dimmed: false,
            failure: null,
            firstPage: 1,
            mode: ViewMode.Continuous,
            page: 1,
            pageAspect: Math.SQRT2,
            pageCount: 0,
            reloading: false,
            scale: 1,
            source: null,
            status: ViewerStatus.Idle,
            zoom: ZoomPreset.Auto,
        });
    });

    it('loads a document at the requested page and shows it once rendered', async () => {
        const loading = controller.load('/a.pdf', { page: 37 });

        expect(controller.getState().status).toBe(ViewerStatus.Loading);
        expect(engine.stage(0).opened).toEqual({
            pages: null,
            settings: {
                dimmed: false,
                mode: ViewMode.Continuous,
                zoom: ZoomPreset.Auto,
            },
            source: '/a.pdf',
            target: { page: 37 },
        });
        expect(engine.stage(0).isShown).toBe(false);

        engine.stage(0).finish(211);
        await loading;

        expect(engine.stage(0).isShown).toBe(true);
        expect(controller.getState()).toMatchObject({
            failure: null,
            page: 37,
            pageAspect: 1.5,
            pageCount: 211,
            reloading: false,
            source: '/a.pdf',
            status: ViewerStatus.Ready,
        });
    });

    it('names the page the reader asked for before the document is there', async () => {
        controller.show({ page: 151 });
        expect(controller.getState()).toMatchObject({
            page: 151,
            status: ViewerStatus.Idle,
        });

        const loading = controller.load('/a.pdf', { page: 152 });
        expect(controller.getState()).toMatchObject({
            page: 152,
            status: ViewerStatus.Loading,
        });

        engine.stage(0).fail('Missing PDF');
        await loading;
        expect(controller.getState()).toMatchObject({
            page: 152,
            status: ViewerStatus.Failed,
        });
    });

    it('dims the pages without touching the layout or the zoom', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(3);
        await first;

        controller.setDimmed(true);

        expect(controller.getState().dimmed).toBe(true);
        expect(engine.stage(0).applied).toEqual([
            {
                dimmed: true,
                mode: ViewMode.Continuous,
                zoom: ZoomPreset.Auto,
            },
        ]);
    });

    it('marks a match by its place on the page of a chapter window', async () => {
        const first = controller.load('/a.pdf', { page: 12 }, 10, 20);
        engine.stage(0).finish(11);
        await first;

        controller.mark({ lines: [90, 300], order: 1, page: 12 });
        controller.mark(null);

        expect(engine.stage(0).marked).toEqual([
            { lines: [90, 300], order: 1, page: 3 },
            null,
        ]);
    });

    it('clamps the first page to the document', async () => {
        const loading = controller.load('/a.pdf', { page: 500 });
        engine.stage(0).finish(211);
        await loading;

        expect(controller.getState().page).toBe(211);
    });

    it('reports a failed first load and releases the stage', async () => {
        const loading = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).fail('Missing PDF');
        await loading;

        expect(engine.stage(0).isDestroyed).toBe(true);
        expect(controller.getState()).toMatchObject({
            failure: { detail: 'Missing PDF', kind: FailureKind.Broken },
            status: ViewerStatus.Failed,
        });
    });

    it('keeps the reason of a refused request and forgets it on a retry', async () => {
        const loading = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).fail(RequestError.answered(404));
        await loading;

        expect(controller.getState()).toMatchObject({
            failure: { detail: 'HTTP 404', kind: FailureKind.Refused },
            status: ViewerStatus.Failed,
        });

        const retry = controller.retry();
        expect(controller.getState()).toMatchObject({
            failure: null,
            status: ViewerStatus.Loading,
        });
        engine.stage(1).finish(10);
        await retry;
        expect(controller.getState()).toMatchObject({
            failure: null,
            source: '/a.pdf',
            status: ViewerStatus.Ready,
        });
    });

    it('tries the part of the book again that failed, not the one on screen', async () => {
        const opening = controller.load('/a.pdf', { page: 3 }, 1, 9);
        engine.stage(0).finish(9);
        await opening;
        controller.setWindows((page) => ({
            first: page,
            last: page + 4,
            source: '/a.pdf',
        }));
        controller.goTo({ page: 12 });
        engine.stage(1).fail('gone');
        await vi.waitFor(() => {
            expect(controller.getState().failure).not.toBeNull();
        });

        const retry = controller.retry();
        engine.stage(2).finish(5);
        await retry;

        expect(controller.getState()).toMatchObject({
            failure: null,
            firstPage: 12,
            page: 12,
        });
    });

    it('has nothing to try again while nothing failed', async () => {
        const opening = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(9);
        await opening;

        await controller.retry();

        expect(engine.stages).toHaveLength(1);
    });

    it('reloads a new version at the same position and swaps without a gap', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(211);
        await first;
        engine.stage(0).emitPage(42);
        engine.stage(0).here = { page: 42, top: 300 };

        const reloading = controller.reloadKeepingPosition('/b.pdf');

        expect(controller.getState()).toMatchObject({
            page: 42,
            reloading: true,
            source: '/a.pdf',
            status: ViewerStatus.Ready,
        });
        expect(engine.stage(1).opened?.target).toEqual({ page: 42, top: 300 });
        expect(engine.stage(0).isDestroyed).toBe(false);

        engine.stage(1).finish(212);
        await reloading;

        expect(engine.stage(1).isShown).toBe(true);
        expect(engine.stage(0).isDestroyed).toBe(true);
        expect(controller.getState()).toMatchObject({
            page: 42,
            pageCount: 212,
            reloading: false,
            source: '/b.pdf',
        });
    });

    it('follows the reader when they scroll while the new version loads', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(211);
        await first;
        engine.stage(0).here = { page: 10, top: 50 };

        const reloading = controller.reloadKeepingPosition('/b.pdf');
        engine.stage(0).here = { page: 12, top: 80 };
        engine.stage(1).finish(211);
        await reloading;

        expect(engine.stage(1).gone).toEqual([{ page: 12, top: 80 }]);
    });

    it('keeps the current version on screen when a reload fails', async () => {
        const first = controller.load('/a.pdf', { page: 3 });
        engine.stage(0).finish(211);
        await first;

        const reloading = controller.reloadKeepingPosition('/b.pdf');
        engine.stage(1).fail('corrupt');
        await reloading;

        expect(engine.stage(0).isDestroyed).toBe(false);
        expect(engine.stage(1).isDestroyed).toBe(true);
        expect(controller.getState()).toMatchObject({
            failure: { detail: 'corrupt', kind: FailureKind.Broken },
            reloading: false,
            source: '/a.pdf',
            status: ViewerStatus.Ready,
        });
    });

    it('drops a slow load that a newer one overtook', async () => {
        const slow = controller.load('/a.pdf', { page: 1 });
        const fast = controller.load('/b.pdf', { page: 5 });
        engine.stage(1).finish(100);
        await fast;
        engine.stage(0).finish(100);
        await slow;

        expect(engine.stage(0).isDestroyed).toBe(true);
        expect(engine.stage(0).isShown).toBe(false);
        expect(controller.getState()).toMatchObject({
            page: 5,
            source: '/b.pdf',
            status: ViewerStatus.Ready,
        });
    });

    it('ignores a failure from a load that was overtaken', async () => {
        const slow = controller.load('/a.pdf', { page: 1 });
        const fast = controller.load('/b.pdf', { page: 1 });
        engine.stage(1).finish(100);
        await fast;
        engine.stage(0).fail('late failure');
        await slow;

        expect(controller.getState()).toMatchObject({
            failure: null,
            source: '/b.pdf',
            status: ViewerStatus.Ready,
        });
    });

    it('does not reopen the document it already shows', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(50);
        await first;

        await controller.reloadKeepingPosition('/a.pdf');
        await controller.load('/a.pdf', { page: 9 });

        expect(engine.stages).toHaveLength(1);
        expect(engine.stage(0).gone).toEqual([{ page: 9 }]);
        expect(controller.getState().page).toBe(9);
    });

    it('turns pages through the stage, which knows about spreads', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(3);
        await first;

        controller.previous();
        controller.next();
        engine.stage(0).emitPage(3);
        controller.next();
        controller.previous();

        expect(engine.stage(0).steps).toEqual([1, -1]);
    });

    it('jumps straight to a page and clamps it to the document', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(3);
        await first;

        controller.goTo({ page: 2, top: 120 });
        controller.goTo({ page: 9 });

        expect(engine.stage(0).gone).toEqual([
            { page: 2, top: 120 },
            { page: 3 },
        ]);
        expect(controller.getState().page).toBe(3);
    });

    it('reports where each jump started, but not a jump to where the reader already is', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        const starts: ViewerTarget[] = [];
        controller.onJump((from) => {
            starts.push(from);
        });
        engine.stage(0).emitPage(4);

        controller.goTo({ page: 30, top: 80 });
        controller.goTo({ page: 30, top: 80 });

        expect(starts).toEqual([{ page: 4 }]);
        expect(controller.location()).toEqual({ page: 30, top: 80 });
    });

    it('shows a place without reporting it as a jump', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        const starts: ViewerTarget[] = [];
        controller.onJump((from) => {
            starts.push(from);
        });

        controller.show({ page: 30, top: 80 });

        expect(engine.stage(0).gone).toEqual([{ page: 30, top: 80 }]);
        expect(controller.getState().page).toBe(30);
        expect(starts).toEqual([]);
    });

    it('does not report page turns as jumps', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        const starts: ViewerTarget[] = [];
        controller.onJump((from) => {
            starts.push(from);
        });

        controller.next();
        controller.previous();

        expect(starts).toEqual([]);
    });

    it('shows a window of the book with the book page numbers', async () => {
        const first = controller.load('/ch.pdf', { page: 41 }, 40);
        engine.stage(0).finish(5);
        await first;

        expect(engine.stage(0).opened?.target).toEqual({ page: 2 });
        expect(controller.getState()).toMatchObject({
            firstPage: 40,
            page: 41,
            pageCount: 5,
        });

        engine.stage(0).emitPage(3);
        expect(controller.getState().page).toBe(42);
        expect(controller.location()).toEqual({ page: 42 });

        controller.goTo({ page: 44, top: 20 });
        expect(engine.stage(0).gone.at(-1)).toEqual({ page: 5, top: 20 });
    });

    it('keeps a jump outside the window inside it when no window can be opened', async () => {
        const first = controller.load('/ch.pdf', { page: 41 }, 40);
        engine.stage(0).finish(5);
        await first;

        controller.goTo({ page: 90 });

        expect(controller.getState().page).toBe(44);
    });

    it('opens the window that holds a page outside the current one', async () => {
        const first = controller.load('/ch.pdf', { page: 41 }, 40);
        engine.stage(0).finish(5);
        await first;
        controller.setWindows((page) =>
            page >= 45 && page <= 50
                ? { first: 45, last: null, source: '/next.pdf' }
                : null,
        );
        const starts: ViewerTarget[] = [];
        controller.onJump((from) => {
            starts.push(from);
        });

        controller.goTo({ page: 47, top: 5 });
        expect(engine.stage(1).opened).toMatchObject({
            source: '/next.pdf',
            target: { page: 3, top: 5 },
        });
        expect(starts).toEqual([{ page: 41 }]);
        engine.stage(1).finish(6);
        await settle();

        expect(controller.getState()).toMatchObject({
            firstPage: 45,
            page: 47,
            source: '/next.pdf',
        });
    });

    it('opens a window onto part of the same document', async () => {
        const first = controller.load('/book.pdf', { page: 41 }, 40, 44);
        engine.stage(0).finish(5);
        await first;
        controller.setWindows((page) =>
            page >= 45 && page <= 50
                ? { first: 45, last: 50, source: '/book.pdf' }
                : null,
        );

        controller.goTo({ page: 47 });
        engine.stage(1).finish(6);
        await settle();

        expect(engine.stage(1).opened).toMatchObject({
            pages: { end: 50, start: 45 },
            source: '/book.pdf',
        });
        expect(controller.getState()).toMatchObject({
            firstPage: 45,
            page: 47,
        });
    });

    it('turns the page into the next window at the end of the current one', async () => {
        const first = controller.load('/ch.pdf', { page: 44 }, 40);
        engine.stage(0).finish(5);
        await first;
        controller.setWindows((page) =>
            page === 45 ? { first: 45, last: null, source: '/next.pdf' } : null,
        );

        controller.next();

        expect(engine.stage(0).steps).toEqual([]);
        expect(engine.stage(1).opened?.target).toEqual({ page: 1 });
    });

    it('draws thumbnails by book page number', async () => {
        const first = controller.load('/ch.pdf', { page: 41 }, 40);
        engine.stage(0).finish(5);
        await first;

        controller.renderThumbnail(42, CANVAS, 80);

        expect(engine.stage(0).thumbnails).toEqual([{ page: 3, width: 80 }]);
    });

    it('applies a navigation requested during the first load once it is ready', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        controller.goTo({ page: 30 });
        engine.stage(0).finish(60);
        await first;

        expect(engine.stage(0).gone).toEqual([{ page: 30 }]);
        expect(controller.getState().page).toBe(30);
    });

    it('tracks the page the reader scrolls to on the visible stage only', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        const listener = vi.fn();
        controller.subscribe(listener);

        engine.stage(0).emitPage(7);
        expect(controller.getState().page).toBe(7);
        expect(listener).toHaveBeenCalledTimes(1);

        engine.stage(0).emitPage(7);
        expect(listener).toHaveBeenCalledTimes(1);

        const reloading = controller.reloadKeepingPosition('/b.pdf');
        engine.stage(1).finish(60);
        await reloading;
        listener.mockClear();
        engine.stage(0).emitPage(50);

        expect(controller.getState().page).toBe(7);
        expect(listener).not.toHaveBeenCalled();
    });

    it('closes a load as soon as a newer one starts and swallows its rejection', async () => {
        const unhandled = vi.fn();
        process.on('unhandledRejection', unhandled);
        try {
            const plain = controller.load('/plain.pdf', { page: 18 });
            const highlighted = controller.load('/highlighted.pdf', {
                page: 18,
            });

            expect(engine.stage(0).isDestroyed).toBe(true);
            engine.stage(1).finish(213);
            await Promise.all([plain, highlighted]);
            await settle();

            expect(unhandled).not.toHaveBeenCalled();
            expect(engine.stage(0).isShown).toBe(false);
            expect(controller.getState()).toMatchObject({
                failure: null,
                page: 18,
                source: '/highlighted.pdf',
                status: ViewerStatus.Ready,
            });
        } finally {
            process.off('unhandledRejection', unhandled);
        }
    });

    it('swaps in a new document while the shown one is still initialising', async () => {
        const unhandled = vi.fn();
        process.on('unhandledRejection', unhandled);
        try {
            const plain = controller.load('/plain.pdf', { page: 18 });
            engine.stage(0).finish(213);
            await plain;

            const highlighted =
                controller.reloadKeepingPosition('/highlighted.pdf');
            engine.stage(1).finish(213);
            await highlighted;
            await settle();

            expect(unhandled).not.toHaveBeenCalled();
            expect(engine.stage(0).isDestroyed).toBe(true);
            expect(controller.getState()).toMatchObject({
                page: 18,
                source: '/highlighted.pdf',
            });
        } finally {
            process.off('unhandledRejection', unhandled);
        }
    });

    it('opens every new version with the current view settings', async () => {
        controller = new PdfViewerController(HOST, engine, {
            dimmed: false,
            mode: ViewMode.Spread,
            zoom: 1.25,
        });
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        controller.setMode(ViewMode.SinglePage);

        const reloading = controller.reloadKeepingPosition('/b.pdf');
        engine.stage(1).finish(60);
        await reloading;

        expect(engine.stage(0).opened?.settings).toEqual({
            dimmed: false,
            mode: ViewMode.Spread,
            zoom: 1.25,
        });
        expect(engine.stage(1).opened?.settings).toEqual({
            dimmed: false,
            mode: ViewMode.SinglePage,
            zoom: 1.25,
        });
        expect(controller.getState()).toMatchObject({
            mode: ViewMode.SinglePage,
            zoom: 1.25,
        });
    });

    it('applies a zoom preset or a clamped scale to the visible stage', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;

        controller.setZoom(ZoomPreset.PageWidth);
        controller.setZoom(9);

        expect(engine.stage(0).applied).toEqual([
            {
                dimmed: false,
                mode: ViewMode.Continuous,
                zoom: ZoomPreset.PageWidth,
            },
            { dimmed: false, mode: ViewMode.Continuous, zoom: 3 },
        ]);
        expect(controller.getState().zoom).toBe(3);
    });

    it('zooms in and out along the zoom ladder from the current scale', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        engine.stage(0).emitScale(1.17);

        controller.zoomIn();
        expect(controller.getState().zoom).toBe(1.25);
        engine.stage(0).emitScale(1.25);
        controller.zoomOut();
        expect(controller.getState().zoom).toBe(1.1);
        controller.resetZoom();
        expect(controller.getState().zoom).toBe(ZoomPreset.Auto);
    });

    it('pinches around the pointer within the zoom limits', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        engine.stage(0).emitScale(2);

        controller.pinch(4, { x: 120, y: 300 });

        expect(engine.stage(0).zooms).toEqual([
            { factor: 1.5, origin: { x: 120, y: 300 } },
        ]);
        expect(controller.getState().zoom).toBe(3);
    });

    it('keeps tiny pinch steps instead of rounding them away', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;

        controller.pinch(1.004, null);
        engine.stage(0).emitScale(1.004);
        controller.pinch(1.004, null);

        expect(engine.stage(0).zooms.map(({ factor }) => factor)).toEqual([
            1.004, 1.004,
        ]);
        expect(controller.getState().zoom).toBeCloseTo(1.004 * 1.004, 6);
    });

    it('ignores a pinch beyond the zoom limits', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        engine.stage(0).emitScale(3);

        controller.pinch(1.2, null);

        expect(engine.stage(0).zooms).toEqual([]);
    });

    it('reports the scale of the visible stage only', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        engine.stage(0).emitScale(1.4);
        expect(controller.getState().scale).toBe(1.4);
        const reloading = controller.reloadKeepingPosition('/b.pdf');
        engine.stage(1).finish(60, { scale: 1.2 });
        await reloading;

        engine.stage(0).emitScale(0.6);

        expect(controller.getState().scale).toBe(1.2);
        engine.stage(1).emitScale(1.3);
        expect(controller.getState().scale).toBe(1.3);
    });

    it('passes on a page that is asked for again until nobody listens', () => {
        const onAskAgain = vi.fn();
        const stop = controller.onAskAgain(onAskAgain);

        controller.askAgain(30);
        stop();
        controller.askAgain(31);

        expect(onAskAgain).toHaveBeenCalledExactlyOnceWith(30);
    });

    it('renders thumbnails from the visible document', async () => {
        const canvas = {} as HTMLCanvasElement;
        await controller.renderThumbnail(1, canvas, 120).promise;
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;

        await controller.renderThumbnail(5, canvas, 120).promise;

        expect(engine.stage(0).thumbnails).toEqual([{ page: 5, width: 120 }]);
    });

    it('releases everything on destroy, including loads still in flight', async () => {
        const first = controller.load('/a.pdf', { page: 1 });
        engine.stage(0).finish(60);
        await first;
        const pending = controller.reloadKeepingPosition('/b.pdf');
        const listener = vi.fn();
        controller.subscribe(listener);

        controller.destroy();
        engine.stage(1).finish(60);
        await pending;
        await settle();

        expect(engine.stage(0).isDestroyed).toBe(true);
        expect(engine.stage(1).isDestroyed).toBe(true);
        expect(listener).not.toHaveBeenCalled();
    });
});

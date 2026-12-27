import type * as PdfJs from 'pdfjs-dist';
import type * as PdfJsViewer from 'pdfjs-dist/web/pdf_viewer.mjs';

import { linkTexts } from '~/components/book/viewer/linkTexts';
import {
    markedRect,
    type MarkRect,
    markRects,
} from '~/components/book/viewer/markedRects';
import { orderTextLayer } from '~/components/book/viewer/orderTextLayer';
import { DEFAULT_VIEW_SETTINGS } from '~/components/book/viewer/PdfViewerController';
import {
    type ClientPoint,
    type HitMark,
    type OpenedDocument,
    type PdfEngine,
    type PdfStage,
    type ThumbnailTask,
    type ViewerTarget,
    ViewMode,
    type ViewSettings,
    type Zoom,
} from '~/components/book/viewer/types';
import type { PageSpan } from '~/lib/book/snapshot';
import { reach, RequestError } from '~/lib/request/requestFailure';

type PageLabel = (page: number) => string;

interface PageViewHandle {
    readonly div: HTMLElement;
    readonly viewport: { readonly viewBox: readonly number[] };
}

interface PdfJsRuntime {
    readonly lib: typeof PdfJs;
    readonly viewer: typeof PdfJsViewer;
}

interface ScaleChange {
    readonly scale: number;
}

interface ThumbnailJob {
    isCancelled: boolean;
    render: null | PdfJs.RenderTask;
}

interface ViewArea {
    readonly location: { readonly pageNumber: number; readonly top: number };
}

const LINK_SELECTOR = '.annotationLayer a';
const TEXT_LAYER_ENABLED = 1;
const FIRST_PAINT_TIMEOUT_MS = 1500;
const ZOOM_DRAWING_DELAY_MS = 300;
const PAGE_GAP = 20;
const SCALE_TOLERANCE = 0.005;
const IDLE_THUMBNAIL: ThumbnailTask = {
    cancel: ignoreClosedStage,
    promise: Promise.resolve(),
};
const TRANSPORT_GRACE_MS = 1000;
const STAGE_CLASS =
    '[&_.markedContent]:static! [&_.markedContent]:inline! [&_.textLayer_span]:font-(family-name:--font-persian)! absolute inset-0 overflow-auto overscroll-contain bg-muted/50 focus-visible:outline-none data-[state=hidden]:pointer-events-none data-[state=hidden]:invisible dark:bg-background dark:data-[dimmed=true]:[&_.page]:brightness-75';
const MARK_CLASS =
    'pointer-events-none absolute z-10 rounded-xs outline-2 outline-offset-1 outline-signal';

class PdfJsRuntimeLoader {
    #pending: Promise<PdfJsRuntime> | undefined;

    async #import(): Promise<PdfJsRuntime> {
        try {
            return await importRuntime();
        } catch (error) {
            this.#pending = undefined;
            throw error;
        }
    }

    load(): Promise<PdfJsRuntime> {
        this.#pending ??= this.#import();
        return this.#pending;
    }

    async warm(): Promise<void> {
        try {
            await this.load();
        } catch {}
    }
}

const pdfJs = new PdfJsRuntimeLoader();

class PdfJsStage implements PdfStage {
    readonly #abort = new AbortController();
    #document: null | PdfJs.PDFDocumentProxy = null;
    readonly #element: HTMLDivElement;
    readonly #host: HTMLElement;
    #isDestroyed = false;
    #linkService: null | PdfJsViewer.PDFLinkService = null;
    #location: null | ViewerTarget = null;
    readonly #mark: HTMLDivElement;
    #markedPage: null | number = null;
    #markRequest = 0;
    readonly #pageLabel: PageLabel;
    #pageListener: ((page: number) => void) | null = null;
    readonly #pages: HTMLDivElement;
    #refitFrame = 0;
    #resizeObserver: null | ResizeObserver = null;
    #runtime: null | PdfJsRuntime = null;
    #scaleListener: ((scale: number) => void) | null = null;
    #settings: ViewSettings = DEFAULT_VIEW_SETTINGS;
    #task: null | PdfJs.PDFDocumentLoadingTask = null;
    #viewer: null | PdfJsViewer.PDFViewer = null;

    constructor(host: HTMLElement, pageLabel: PageLabel, label: string) {
        this.#host = host;
        this.#pageLabel = pageLabel;
        this.#element = host.ownerDocument.createElement('div');
        this.#element.dataset.slot = 'pdf-stage';
        this.#element.dataset.state = 'hidden';
        this.#element.className = STAGE_CLASS;
        this.#element.dir = 'ltr';
        this.#element.ariaLabel = label;
        this.#element.role = 'region';
        this.#element.tabIndex = 0;
        this.#mark = host.ownerDocument.createElement('div');
        this.#mark.className = MARK_CLASS;
        this.#mark.dataset.slot = 'current-match';
        this.#pages = host.ownerDocument.createElement('div');
        this.#pages.className = 'pdfViewer pt-5';
        this.#element.append(this.#pages);
        host.append(this.#element);
    }

    #applyLayout(mode: ViewMode): void {
        const viewer = this.#viewer;
        const runtime = this.#runtime;
        if (!viewer || !runtime) return;
        const { ScrollMode, SpreadMode } = runtime.viewer;
        const scroll =
            mode === ViewMode.SinglePage
                ? ScrollMode.PAGE
                : ScrollMode.VERTICAL;
        const spread =
            mode === ViewMode.Spread ? SpreadMode.EVEN : SpreadMode.NONE;
        if (viewer.scrollMode !== scroll) viewer.scrollMode = scroll;
        if (viewer.spreadMode !== spread) viewer.spreadMode = spread;
        this.#pages.dir = mode === ViewMode.Spread ? 'rtl' : 'ltr';
    }

    #applyZoom(zoom: Zoom): void {
        const viewer = this.#viewer;
        if (!viewer) return;
        if (typeof zoom !== 'number') {
            viewer.currentScaleValue = zoom;
            return;
        }
        if (!hasScale(viewer)) {
            viewer.currentScale = zoom;
            return;
        }
        const current = viewer.currentScale;
        if (Math.abs(current - zoom) < SCALE_TOLERANCE) return;
        viewer.updateScale({
            drawingDelay: ZOOM_DRAWING_DELAY_MS,
            origin: this.#viewerOrigin(null),
            scaleFactor: zoom / current,
        });
    }

    #listen(eventBus: PdfJsViewer.EventBus, signal: AbortSignal): void {
        eventBus.on(
            'scalechanging',
            (event: ScaleChange) => {
                this.#scaleListener?.(event.scale);
            },
            { signal },
        );
        eventBus.on(
            'textlayerrendered',
            ({ pageNumber }: { pageNumber: number }) => {
                const layer =
                    this.#pageElement(pageNumber)?.querySelector<HTMLElement>(
                        '.textLayer',
                    );
                if (!layer) return;
                layer.removeAttribute('tabindex');
                orderTextLayer(layer);
            },
            { signal },
        );
        eventBus.on(
            'linkannotationsadded',
            ({ pageNumber }: { pageNumber: number }) => {
                void this.#nameLinks(pageNumber).catch(ignoreClosedStage);
            },
            { signal },
        );
        eventBus.on(
            'pagerendered',
            ({ pageNumber }: { pageNumber: number }) => {
                if (pageNumber === this.#markedPage) this.#attachMark();
            },
            { signal },
        );
        eventBus.on(
            'pagechanging',
            (event: { pageNumber: number }) => {
                this.#pageListener?.(event.pageNumber);
            },
            { signal },
        );
        eventBus.on(
            'updateviewarea',
            ({ location }: ViewArea) => {
                this.#location = {
                    page: location.pageNumber,
                    top: Math.max(
                        0,
                        this.#pageTop(location.pageNumber) - location.top,
                    ),
                };
            },
            { signal },
        );
    }

    #attachMark(): void {
        if (this.#markedPage === null) return;
        this.#pageElement(this.#markedPage)?.append(this.#mark);
    }

    async #nameLinks(page: number): Promise<void> {
        const element = this.#pageElement(page);
        const links = element?.querySelectorAll(LINK_SELECTOR) ?? [];
        if (!element || links.length === 0) return;
        const source = await this.#document?.getPage(page);
        const tree = await source?.getStructTree();
        if (!tree) return;
        const texts = linkTexts(tree);
        for (const link of links) {
            const name = (texts.get(link.id) ?? [])
                .map(
                    (id) =>
                        element.querySelector(`#${CSS.escape(id)}`)
                            ?.textContent,
                )
                .join(' ')
                .trim();
            if (name) link.ariaLabel = name;
        }
    }

    #pageElement(page: number): HTMLElement | null {
        const view: unknown = this.#viewer?.getPageView(page - 1);
        return isPageView(view) ? view.div : null;
    }

    async #findMark({ lines, order, page }: HitMark): Promise<void> {
        const document = this.#document;
        const runtime = this.#runtime;
        if (!document || !runtime) return;
        const request = this.#markRequest;
        const source = await document.getPage(page);
        const drawings = await source.getOperatorList();
        if (request !== this.#markRequest) return;
        const { height, width } = source.getViewport({ scale: 1 });
        const rect = markedRect(
            markRects(drawings, runtime.lib.OPS, height),
            lines,
            order,
        );
        if (!rect) return;
        this.#placeMark(rect, width, height);
        this.#markedPage = page;
        this.#attachMark();
    }

    #placeMark(rect: MarkRect, width: number, height: number): void {
        Object.assign(this.#mark.style, {
            height: share(rect.height, height),
            left: share(rect.left, width),
            top: share(rect.top, height),
            width: share(rect.width, width),
        });
    }

    #observeSize(): void {
        this.#resizeObserver = new ResizeObserver(() => {
            if (this.#refitFrame !== 0) return;
            this.#refitFrame = requestAnimationFrame(() => {
                this.#refitFrame = 0;
                const { zoom } = this.#settings;
                if (typeof zoom !== 'number' && this.#document) {
                    this.#applyZoom(zoom);
                }
            });
        });
        this.#resizeObserver.observe(this.#element);
    }

    #labelPages(count: number, first: number): void {
        for (let index = 0; index < count; index += 1) {
            const view: unknown = this.#viewer?.getPageView(index);
            if (isPageView(view)) {
                view.div.ariaLabel = this.#pageLabel(first + index);
            }
        }
    }

    #pageAspect(): number {
        const view: unknown = this.#viewer?.getPageView(0);
        if (!isPageView(view)) return Math.SQRT2;
        const [left = 0, bottom = 0, right = 0, top = 0] =
            view.viewport.viewBox;
        const width = right - left;
        return width > 0 ? (top - bottom) / width : Math.SQRT2;
    }

    #pageTop(page: number): number {
        const view: unknown = this.#viewer?.getPageView(page - 1);
        return isPageView(view) ? (view.viewport.viewBox[3] ?? 0) : 0;
    }

    #viewerOrigin(point: ClientPoint | null): [number, number] {
        const bounds = this.#element.getBoundingClientRect();
        const x = point?.x ?? bounds.left + bounds.width / 2;
        const y = point?.y ?? bounds.top + bounds.height / 2;
        return [
            x - bounds.left + this.#element.offsetLeft,
            y - bounds.top + this.#element.offsetTop,
        ];
    }

    #scrollTo(viewer: PdfJsViewer.PDFViewer, target: ViewerTarget): void {
        if (!target.top) {
            viewer.scrollPageIntoView({ pageNumber: target.page });
            this.#element.scrollTop -= PAGE_GAP;
            return;
        }
        viewer.scrollPageIntoView({
            allowNegativeOffset: true,
            destArray: [
                null,
                { name: 'XYZ' },
                null,
                this.#pageTop(target.page) - target.top,
                null,
            ],
            pageNumber: target.page,
        });
    }

    apply(settings: ViewSettings): void {
        const previous = this.#settings;
        this.#settings = settings;
        this.#element.dataset.dimmed = String(settings.dimmed);
        if (!this.#document) return;
        if (previous.mode !== settings.mode) this.#applyLayout(settings.mode);
        if (
            previous.mode !== settings.mode ||
            previous.zoom !== settings.zoom
        ) {
            this.#applyZoom(settings.zoom);
        }
    }

    destroy(): void {
        if (this.#isDestroyed) return;
        this.#isDestroyed = true;
        this.#abort.abort();
        this.#resizeObserver?.disconnect();
        cancelAnimationFrame(this.#refitFrame);
        this.#pageListener = null;
        this.#scaleListener = null;
        this.#document = null;
        this.#viewer?.setDocument(null);
        this.#linkService?.setDocument(null);
        this.#element.remove();
        const task = this.#task;
        this.#task = null;
        if (task) {
            setTimeout(() => {
                void task.destroy().catch(ignoreClosedStage);
            }, TRANSPORT_GRACE_MS);
        }
    }

    goTo(target: ViewerTarget): void {
        const viewer = this.#viewer;
        if (!viewer) return;
        this.#location = target;
        const { scrollLeft } = this.#element;
        this.#scrollTo(viewer, target);
        if (
            target.left !== undefined ||
            this.#settings.mode !== ViewMode.Spread
        ) {
            this.#element.scrollLeft = target.left ?? scrollLeft;
        }
    }

    location(): ViewerTarget {
        const { scrollLeft } = this.#element;
        return {
            ...(this.#location ?? {
                page: this.#viewer?.currentPageNumber ?? 1,
            }),
            ...(scrollLeft > 0 && { left: scrollLeft }),
        };
    }

    mark(hit: HitMark | null): void {
        this.#markRequest += 1;
        this.#markedPage = null;
        this.#mark.remove();
        if (hit) void this.#findMark(hit).catch(ignoreClosedStage);
    }

    onPageChange(listener: (page: number) => void): void {
        this.#pageListener = listener;
    }

    onScaleChange(listener: (scale: number) => void): void {
        this.#scaleListener = listener;
    }

    async open(
        source: string,
        target: ViewerTarget,
        settings: ViewSettings,
        pages: null | PageSpan,
    ): Promise<OpenedDocument> {
        const { signal } = this.#abort;
        const [runtime, data] = await Promise.all([
            pdfJs.load(),
            fetchPdf(source, signal),
        ]);
        signal.throwIfAborted();
        const { lib, viewer } = runtime;
        this.#runtime = runtime;
        const eventBus = new viewer.EventBus();
        const linkService = new viewer.PDFLinkService({ eventBus });
        const pdfViewer = new viewer.PDFViewer({
            annotationMode: lib.AnnotationMode.ENABLE,
            container: this.#element,
            eventBus,
            linkService,
            textLayerMode: TEXT_LAYER_ENABLED,
            viewer: this.#pages,
        });
        void pdfViewer.l10n?.destroy();
        linkService.setViewer(pdfViewer);
        this.#linkService = linkService;
        this.#viewer = pdfViewer;
        this.#task = lib.getDocument({ data, disableAutoFetch: true });
        const whole = await this.#task.promise;
        const document = pages ? windowedDocument(whole, pages) : whole;
        signal.throwIfAborted();
        const initialized = nextEvent(eventBus, 'pagesinit', signal);
        pdfViewer.setDocument(document);
        linkService.setDocument(document);
        await initialized;
        this.#labelPages(document.numPages, pages?.start ?? 1);
        this.#document = document;
        this.#settings = settings;
        this.#element.dataset.dimmed = String(settings.dimmed);
        this.#applyLayout(settings.mode);
        this.#applyZoom(settings.zoom);
        this.#listen(eventBus, signal);
        this.#observeSize();
        const page = Math.min(Math.max(1, target.page), document.numPages);
        const painted = nextEvent<{ pageNumber: number }>(
            eventBus,
            'pagerendered',
            signal,
            (event) => event.pageNumber === page,
        );
        this.goTo({ ...target, page });
        pdfViewer.update();
        await Promise.race([painted, delay(FIRST_PAINT_TIMEOUT_MS)]);
        return {
            pageAspect: this.#pageAspect(),
            pageCount: document.numPages,
            scale: pdfViewer.currentScale,
        };
    }

    renderThumbnail(
        page: number,
        canvas: HTMLCanvasElement,
        cssWidth: number,
    ): ThumbnailTask {
        const document = this.#document;
        if (!document) return IDLE_THUMBNAIL;
        const job: ThumbnailJob = { isCancelled: false, render: null };
        const draw = async (): Promise<void> => {
            const pdfPage = await document.getPage(page);
            if (job.isCancelled) return;
            const natural = pdfPage.getViewport({ scale: 1 });
            const pixelRatio = globalThis.devicePixelRatio || 1;
            const viewport = pdfPage.getViewport({
                scale: (cssWidth * pixelRatio) / natural.width,
            });
            canvas.width = Math.round(viewport.width);
            canvas.height = Math.round(viewport.height);
            job.render = pdfPage.render({ canvas, viewport });
            await job.render.promise;
        };
        return {
            cancel: () => {
                job.isCancelled = true;
                job.render?.cancel();
            },
            promise: draw(),
        };
    }

    step(direction: -1 | 1): void {
        if (direction > 0) this.#viewer?.nextPage();
        else this.#viewer?.previousPage();
    }

    zoomBy(factor: number, origin: ClientPoint | null): void {
        const viewer = this.#viewer;
        if (!viewer || !hasScale(viewer)) return;
        viewer.updateScale({
            drawingDelay: ZOOM_DRAWING_DELAY_MS,
            origin: this.#viewerOrigin(origin),
            scaleFactor: factor,
        });
    }

    show(): void {
        const isFocusInside = this.#host.contains(
            this.#host.ownerDocument.activeElement,
        );
        this.#element.dataset.state = 'visible';
        if (isFocusInside) this.#element.focus({ preventScroll: true });
    }
}

export class PdfJsEngine implements PdfEngine {
    readonly #label: string;
    readonly #pageLabel: PageLabel;

    constructor(pageLabel: PageLabel, label: string) {
        this.#pageLabel = pageLabel;
        this.#label = label;
    }

    createStage(host: HTMLElement): PdfStage {
        return new PdfJsStage(host, this.#pageLabel, this.#label);
    }
}

export function preloadPdfJs(): Promise<void> {
    return pdfJs.warm();
}

function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPdf(
    source: string,
    signal: AbortSignal,
): Promise<Uint8Array> {
    const response = await reach(source, { signal });
    if (!response.ok) {
        throw RequestError.answered(response.status);
    }
    return new Uint8Array(await response.arrayBuffer());
}

function hasScale(viewer: PdfJsViewer.PDFViewer): boolean {
    return Boolean(viewer.currentScaleValue);
}

function ignoreClosedStage(): void {
    return;
}

async function importRuntime(): Promise<PdfJsRuntime> {
    const [runtime] = await Promise.all([
        importScripts(),
        import('pdfjs-dist/web/pdf_viewer.css'),
    ]);
    return runtime;
}

async function importScripts(): Promise<PdfJsRuntime> {
    if (isModernBuildSupported()) {
        const lib = await import('pdfjs-dist');
        lib.GlobalWorkerOptions.workerPort ??= new Worker(
            new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url),
            { type: 'module' },
        );
        return { lib, viewer: await import('pdfjs-dist/web/pdf_viewer.mjs') };
    }
    const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    lib.GlobalWorkerOptions.workerPort ??= new Worker(
        new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url),
        { type: 'module' },
    );
    return {
        lib,
        viewer: await import('pdfjs-dist/legacy/web/pdf_viewer.mjs'),
    };
}

function isModernBuildSupported(): boolean {
    return (
        'getOrInsertComputed' in Map.prototype &&
        typeof Iterator === 'function' &&
        'find' in Iterator.prototype
    );
}

function isPageView(value: unknown): value is PageViewHandle {
    if (
        typeof value !== 'object' ||
        value === null ||
        !('viewport' in value) ||
        !('div' in value && value.div instanceof HTMLElement)
    ) {
        return false;
    }
    const { viewport } = value;
    return (
        typeof viewport === 'object' &&
        viewport !== null &&
        'viewBox' in viewport &&
        Array.isArray(viewport.viewBox) &&
        viewport.viewBox.every((edge) => typeof edge === 'number')
    );
}

function nextEvent<T>(
    eventBus: PdfJsViewer.EventBus,
    name: string,
    signal: AbortSignal,
    isWanted: (event: T) => boolean = () => true,
): Promise<T> {
    const promise = new Promise<T>((resolve, reject) => {
        const listener = (event: T) => {
            if (!isWanted(event)) return;
            eventBus.off(name, listener);
            resolve(event);
        };
        eventBus.on(name, listener, { signal });
        signal.addEventListener(
            'abort',
            () => {
                reject(new DOMException('The stage was closed.', 'AbortError'));
            },
            { once: true },
        );
    });
    void promise.catch(ignoreClosedStage);
    return promise;
}

function share(part: number, whole: number): string {
    return `${String((part / whole) * 100)}%`;
}

function windowedDocument(
    document: PdfJs.PDFDocumentProxy,
    { end, start }: PageSpan,
): PdfJs.PDFDocumentProxy {
    const offset = start - 1;
    return new Proxy(document, {
        get(target, property) {
            switch (property) {
                case 'getPage': {
                    return (page: number) => target.getPage(page + offset);
                }
                case 'getPageIndex': {
                    return async (
                        ref: Parameters<typeof target.getPageIndex>[0],
                    ) => {
                        const index = await target.getPageIndex(ref);
                        return index - offset;
                    };
                }
                case 'getPageLabels': {
                    return async () => {
                        const labels = await target.getPageLabels();
                        return labels?.slice(offset, end) ?? null;
                    };
                }
                case 'numPages': {
                    return end - offset;
                }
                default: {
                    const value: unknown = Reflect.get(
                        target,
                        property,
                        target,
                    );
                    return typeof value === 'function'
                        ? (...args: unknown[]): unknown =>
                              Reflect.apply(value, target, args)
                        : value;
                }
            }
        },
    });
}

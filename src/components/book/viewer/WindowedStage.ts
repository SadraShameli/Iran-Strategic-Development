import type {
    ClientPoint,
    HitMark,
    OpenedDocument,
    PdfStage,
    ThumbnailTask,
    ViewerTarget,
    ViewSettings,
} from '~/components/book/viewer/types';

export class WindowedStage implements PdfStage {
    readonly #first: number;
    readonly #last: null | number;
    readonly #stage: PdfStage;

    constructor(stage: PdfStage, first: number, last: null | number) {
        this.#stage = stage;
        this.#first = first;
        this.#last = last;
    }

    #inner<T extends ViewerTarget>(target: T): T {
        return { ...target, page: target.page - this.#first + 1 };
    }

    #outer(page: number): number {
        return page + this.#first - 1;
    }

    apply(settings: ViewSettings): void {
        this.#stage.apply(settings);
    }

    destroy(): void {
        this.#stage.destroy();
    }

    goTo(target: ViewerTarget): void {
        this.#stage.goTo(this.#inner(target));
    }

    location(): ViewerTarget {
        const here = this.#stage.location();
        return { ...here, page: this.#outer(here.page) };
    }

    mark(hit: HitMark | null): void {
        this.#stage.mark(hit && this.#inner(hit));
    }

    onPageChange(listener: (page: number) => void): void {
        this.#stage.onPageChange((page) => {
            listener(this.#outer(page));
        });
    }

    onScaleChange(listener: (scale: number) => void): void {
        this.#stage.onScaleChange(listener);
    }

    open(
        source: string,
        target: ViewerTarget,
        settings: ViewSettings,
    ): Promise<OpenedDocument> {
        return this.#stage.open(
            source,
            this.#inner(target),
            settings,
            this.#last === null
                ? null
                : { end: this.#last, start: this.#first },
        );
    }

    renderThumbnail(
        page: number,
        canvas: HTMLCanvasElement,
        cssWidth: number,
    ): ThumbnailTask {
        return this.#stage.renderThumbnail(
            page - this.#first + 1,
            canvas,
            cssWidth,
        );
    }

    show(): void {
        this.#stage.show();
    }

    step(direction: -1 | 1): void {
        this.#stage.step(direction);
    }

    zoomBy(factor: number, origin: ClientPoint | null): void {
        this.#stage.zoomBy(factor, origin);
    }
}

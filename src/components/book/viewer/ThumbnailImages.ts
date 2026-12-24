const IMAGE_TYPE = 'image/webp';
const IMAGE_QUALITY = 0.85;

interface ShownImage {
    readonly source: string;
    readonly url: string;
}

class ThumbnailEncodeError extends Error {
    constructor(page: number) {
        super(`The thumbnail of page ${String(page)} could not be encoded`);
        this.name = 'ThumbnailEncodeError';
    }
}

export class ThumbnailImages {
    readonly #listeners = new Set<() => void>();
    readonly #replaced = new Map<string, string>();
    readonly #shown = new Map<number, ShownImage>();
    #urls: ReadonlyMap<number, string> = new Map();

    loaded = (url: string): void => {
        const previous = this.#replaced.get(url);
        if (previous === undefined) return;
        this.#replaced.delete(url);
        URL.revokeObjectURL(previous);
    };

    subscribe = (listener: () => void): (() => void) => {
        this.#listeners.add(listener);
        return () => {
            this.#listeners.delete(listener);
        };
    };

    urls = (): ReadonlyMap<number, string> => this.#urls;

    #publish(): void {
        this.#urls = new Map(
            [...this.#shown].map(([page, { url }]) => [page, url]),
        );
        for (const listener of this.#listeners) listener();
    }

    encode(canvas: HTMLCanvasElement, page: number): Promise<string> {
        return new Promise((resolve, reject) => {
            canvas.toBlob(
                (blob) => {
                    if (blob) resolve(URL.createObjectURL(blob));
                    else reject(new ThumbnailEncodeError(page));
                },
                IMAGE_TYPE,
                IMAGE_QUALITY,
            );
        });
    }

    free(): void {
        for (const { url } of this.#shown.values()) URL.revokeObjectURL(url);
        for (const url of this.#replaced.values()) URL.revokeObjectURL(url);
        this.#shown.clear();
        this.#replaced.clear();
        this.#urls = new Map();
    }

    isCurrent(page: number, source: string): boolean {
        return this.#shown.get(page)?.source === source;
    }

    show(page: number, url: string, source: string): void {
        const previous = this.#shown.get(page);
        this.#shown.set(page, { source, url });
        if (previous) this.#replaced.set(url, previous.url);
        this.#publish();
    }
}

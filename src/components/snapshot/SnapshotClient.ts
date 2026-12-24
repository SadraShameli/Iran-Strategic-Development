import { type BookSnapshot, bookSnapshotSchema } from '~/lib/book/snapshot';

export enum SnapshotStatus {
    Loading = 'loading',
    Missing = 'missing',
    Ready = 'ready',
    SignedOut = 'signed-out',
    Unreachable = 'unreachable',
}

export interface SnapshotClientOptions {
    readonly fetch: typeof globalThis.fetch;
    readonly intervalMs: number;
    readonly url: string;
    readonly visibility: VisibilitySource;
}

export interface SnapshotState {
    readonly etag: null | string;
    readonly snapshot: BookSnapshot | null;
    readonly status: SnapshotStatus;
}

export interface VisibilitySource {
    isHidden(): boolean;
    onChange(listener: () => void): () => void;
}

const HTTP_NOT_MODIFIED = 304;
const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;

export const INITIAL_SNAPSHOT_STATE: SnapshotState = {
    etag: null,
    snapshot: null,
    status: SnapshotStatus.Loading,
};

export class SnapshotClient {
    readonly #listeners = new Set<() => void>();
    readonly #options: SnapshotClientOptions;
    #inFlight: AbortController | null = null;
    #isRunning = false;
    #state: SnapshotState = INITIAL_SNAPSHOT_STATE;
    #stopWatchingVisibility: (() => void) | null = null;
    #timer: ReturnType<typeof setTimeout> | undefined;

    getState = (): SnapshotState => this.#state;

    subscribe = (listener: () => void): (() => void) => {
        this.#listeners.add(listener);
        return () => {
            this.#listeners.delete(listener);
        };
    };

    constructor(options: SnapshotClientOptions) {
        this.#options = options;
    }

    #apply(change: Partial<SnapshotState>): void {
        if (!this.#isRunning) return;
        const next = { ...this.#state, ...change };
        if (
            next.status === this.#state.status &&
            next.etag === this.#state.etag &&
            next.snapshot === this.#state.snapshot
        ) {
            return;
        }
        this.#state = next;
        for (const listener of this.#listeners) listener();
    }

    async #fetch(signal: AbortSignal): Promise<Partial<SnapshotState>> {
        const { etag } = this.#state;
        const response = await this.#options.fetch(this.#options.url, {
            cache: 'no-store',
            headers: etag ? { 'If-None-Match': etag } : {},
            signal,
        });
        if (response.status === HTTP_NOT_MODIFIED) {
            return { status: SnapshotStatus.Ready };
        }
        if (response.status === HTTP_NOT_FOUND) {
            return {
                etag: null,
                snapshot: null,
                status: SnapshotStatus.Missing,
            };
        }
        if (response.status === HTTP_UNAUTHORIZED) {
            return { status: SnapshotStatus.SignedOut };
        }
        if (!response.ok) return { status: SnapshotStatus.Unreachable };
        const parsed = bookSnapshotSchema.safeParse(await response.json());
        if (!parsed.success) return { status: SnapshotStatus.Unreachable };
        return {
            etag: response.headers.get('etag'),
            snapshot: parsed.data,
            status: SnapshotStatus.Ready,
        };
    }

    #onVisibilityChange(): void {
        if (this.#options.visibility.isHidden()) {
            clearTimeout(this.#timer);
            return;
        }
        void this.refresh();
    }

    #schedule(): void {
        clearTimeout(this.#timer);
        if (!this.#isRunning || this.#options.visibility.isHidden()) return;
        this.#timer = setTimeout(() => {
            void this.refresh();
        }, this.#options.intervalMs);
    }

    async refresh(): Promise<void> {
        if (this.#inFlight) return;
        clearTimeout(this.#timer);
        const request = new AbortController();
        this.#inFlight = request;
        try {
            this.#apply(await this.#fetch(request.signal));
        } catch {
            if (!request.signal.aborted) {
                this.#apply({ status: SnapshotStatus.Unreachable });
            }
        } finally {
            if (this.#inFlight === request) this.#inFlight = null;
            this.#schedule();
        }
    }

    start(): void {
        if (this.#isRunning) return;
        this.#isRunning = true;
        this.#stopWatchingVisibility = this.#options.visibility.onChange(() => {
            this.#onVisibilityChange();
        });
        if (!this.#options.visibility.isHidden()) void this.refresh();
    }

    stop(): void {
        this.#isRunning = false;
        clearTimeout(this.#timer);
        this.#stopWatchingVisibility?.();
        this.#stopWatchingVisibility = null;
        this.#inFlight?.abort();
        this.#inFlight = null;
    }
}

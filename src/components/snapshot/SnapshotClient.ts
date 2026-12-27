import {
    type BookSnapshot,
    BUILDING_HEADER,
    isCurrentSnapshot,
    MEMBER_HEADER,
    ORDER_HEADER,
} from '~/lib/book/snapshot';
import { reachSoon } from '~/lib/request/requestFailure';

export enum SnapshotStatus {
    Loading = 'loading',
    Missing = 'missing',
    Ready = 'ready',
    SignedOut = 'signed-out',
    Unreachable = 'unreachable',
}

export interface SnapshotClientOptions {
    readonly buildingIntervalMs: number;
    readonly fetch: typeof globalThis.fetch;
    readonly idleIntervalMs: number;
    readonly url: string;
    readonly visibility: VisibilitySource;
}

export interface SnapshotState {
    readonly etag: null | string;
    readonly isBuilding: boolean;
    readonly member: null | string;
    readonly snapshot: BookSnapshot | null;
    readonly status: SnapshotStatus;
    readonly storedOrder: null | string;
}

export interface VisibilitySource {
    isHidden(): boolean;
    onChange(listener: () => void): () => void;
}

const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;

const UNREACHABLE: Partial<SnapshotState> = {
    isBuilding: false,
    status: SnapshotStatus.Unreachable,
};

export const INITIAL_SNAPSHOT_STATE: SnapshotState = {
    etag: null,
    isBuilding: false,
    member: null,
    snapshot: null,
    status: SnapshotStatus.Loading,
    storedOrder: null,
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
            next.isBuilding === this.#state.isBuilding &&
            next.member === this.#state.member &&
            next.storedOrder === this.#state.storedOrder &&
            next.snapshot === this.#state.snapshot
        ) {
            return;
        }
        this.#state = next;
        for (const listener of this.#listeners) listener();
    }

    async #fetch(request: AbortController): Promise<Partial<SnapshotState>> {
        const response = await reachSoon(
            this.#options.url,
            { cache: 'no-cache' },
            request,
            this.#options.fetch,
        );
        const etag = response.headers.get('etag');
        const isBuilding = response.headers.get(BUILDING_HEADER) === 'true';
        const member = response.headers.get(MEMBER_HEADER);
        const order = response.headers.get(ORDER_HEADER);
        const storedOrder = order === '' ? null : order;
        if (response.status === HTTP_NOT_FOUND) {
            return {
                etag: null,
                isBuilding,
                member,
                snapshot: null,
                status: SnapshotStatus.Missing,
                storedOrder,
            };
        }
        if (response.status === HTTP_UNAUTHORIZED) {
            return { isBuilding: false, status: SnapshotStatus.SignedOut };
        }
        if (!response.ok) return UNREACHABLE;
        if (etag !== null && etag === this.#state.etag) {
            await response.body?.cancel();
            return {
                isBuilding,
                member,
                status: SnapshotStatus.Ready,
                storedOrder,
            };
        }
        const snapshot: unknown = await response.json();
        if (!isCurrentSnapshot(snapshot)) return UNREACHABLE;
        return {
            etag,
            isBuilding,
            member,
            snapshot,
            status: SnapshotStatus.Ready,
            storedOrder,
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
        const { buildingIntervalMs, idleIntervalMs } = this.#options;
        this.#timer = setTimeout(
            () => {
                void this.refresh();
            },
            this.#state.isBuilding ? buildingIntervalMs : idleIntervalMs,
        );
    }

    async orderSaved(storedOrder: string): Promise<void> {
        this.#apply({ storedOrder });
        await this.reload();
    }

    async refresh(): Promise<void> {
        if (this.#inFlight) return;
        clearTimeout(this.#timer);
        const request = new AbortController();
        this.#inFlight = request;
        try {
            const change = await this.#fetch(request);
            if (this.#inFlight === request) this.#apply(change);
        } catch {
            if (this.#inFlight === request) this.#apply(UNREACHABLE);
        } finally {
            if (this.#inFlight === request) {
                this.#inFlight = null;
                this.#schedule();
            }
        }
    }

    async reload(): Promise<void> {
        this.#inFlight?.abort();
        this.#inFlight = null;
        await this.refresh();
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

export function orderToEdit({
    snapshot,
    storedOrder,
}: SnapshotState): null | string {
    const shown = snapshot?.manifestSha ?? null;
    return shown === storedOrder ? shown : null;
}

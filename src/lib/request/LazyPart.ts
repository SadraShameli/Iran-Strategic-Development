export enum PartState {
    Failed = 'failed',
    Loading = 'loading',
    Ready = 'ready',
}

export type LoadedPart<T> =
    | { readonly part: T; readonly state: PartState.Ready }
    | { readonly state: PartState.Failed }
    | { readonly state: PartState.Loading };

export const LOADING_PART = { state: PartState.Loading } as const;

export class LazyPart<T> {
    #current: LoadedPart<T> = LOADING_PART;
    readonly #import: () => Promise<T>;
    readonly #listeners = new Set<() => void>();
    #pending: Promise<void> | undefined;

    readonly getCurrent = (): LoadedPart<T> => this.#current;

    readonly load = (): Promise<void> => {
        this.#pending ??= this.#load();
        return this.#pending;
    };

    readonly subscribe = (listener: () => void): (() => void) => {
        this.#listeners.add(listener);
        return () => {
            this.#listeners.delete(listener);
        };
    };

    constructor(importPart: () => Promise<T>) {
        this.#import = importPart;
    }

    async #load(): Promise<void> {
        this.#show(LOADING_PART);
        try {
            const part = await this.#import();
            this.#show({ part, state: PartState.Ready });
        } catch {
            this.#pending = undefined;
            this.#show({ state: PartState.Failed });
        }
    }

    #show(next: LoadedPart<T>): void {
        if (next === this.#current) return;
        this.#current = next;
        for (const listener of this.#listeners) listener();
    }
}

const LIFETIME_MS = 5000;

type Ask<T> = (name: string, signal?: AbortSignal) => Promise<T>;

interface Early<T> {
    readonly answer: Promise<null | { readonly value: T }>;
    readonly askedAt: number;
    readonly name: string;
}

export class EarlyAnswer<T> {
    readonly #ask: Ask<T>;
    #early: Early<T> | null = null;

    constructor(ask: Ask<T>) {
        this.#ask = ask;
    }

    #current(name: string): Early<T> | null {
        const early = this.#early;
        return early?.name === name &&
            performance.now() - early.askedAt < LIFETIME_MS
            ? early
            : null;
    }

    async #prepared(name: string): Promise<null | { readonly value: T }> {
        try {
            return { value: await this.#ask(name) };
        } catch {
            return null;
        }
    }

    forget(): void {
        this.#early = null;
    }

    prepare(name: string): void {
        if (this.#current(name)) return;
        this.#early = {
            answer: this.#prepared(name),
            askedAt: performance.now(),
            name,
        };
    }

    async read(name: string, signal?: AbortSignal): Promise<T> {
        const early = this.#current(name);
        this.forget();
        const prepared = await early?.answer;
        return prepared ? prepared.value : this.#ask(name, signal);
    }
}

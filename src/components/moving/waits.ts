interface Wait {
    readonly said: string | undefined;
}

class Waits {
    readonly #listeners = new Set<() => void>();
    #waiting: readonly Wait[] = [];

    #change(waiting: readonly Wait[]): void {
        this.#waiting = waiting;
        for (const listener of this.#listeners) listener();
    }

    begin(said?: string): () => void {
        const wait: Wait = { said };
        this.#change([...this.#waiting, wait]);
        return () => {
            this.#change(this.#waiting.filter((other) => other !== wait));
        };
    }

    readonly hasAny = (): boolean => this.#waiting.length > 0;

    said(): string | undefined {
        return this.#waiting[0]?.said;
    }

    readonly subscribe = (listener: () => void): (() => void) => {
        this.#listeners.add(listener);
        return () => {
            this.#listeners.delete(listener);
        };
    };
}

export const waits = new Waits();

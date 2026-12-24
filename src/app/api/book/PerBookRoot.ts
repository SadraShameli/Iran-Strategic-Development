import 'server-only';

export class PerBookRoot<T> {
    readonly #instances = new Map<string, Promise<T>>();
    readonly #open: () => Promise<T>;

    constructor(open: () => Promise<T>) {
        this.#open = open;
    }

    async #create(key: string): Promise<T> {
        try {
            return await this.#open();
        } catch (error) {
            this.#instances.delete(key);
            throw error;
        }
    }

    get(): Promise<T> {
        const key = [
            process.env.BOOK_ROOT,
            process.env.BOOK_OUTPUT_DIRECTORY,
        ].join('\n');
        const known = this.#instances.get(key);
        if (known) return known;
        const opening = this.#create(key);
        this.#instances.set(key, opening);
        return opening;
    }
}

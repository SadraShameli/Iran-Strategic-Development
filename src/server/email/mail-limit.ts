export interface Share {
    readonly most: number;
    readonly name: string;
    readonly withinMs: number;
}

interface Taken {
    readonly endsAt: number;
    readonly name: string;
}

export class MailLimit {
    #taken: readonly Taken[] = [];

    take(shares: readonly Share[], now: number): (() => void) | null {
        const running = this.#taken.filter(({ endsAt }) => endsAt > now);
        this.#taken = running;
        const isFull = shares.some(
            ({ most, name }) =>
                running.filter((one) => one.name === name).length >= most,
        );
        if (isFull) return null;
        const own = shares.map(({ name, withinMs }) => ({
            endsAt: now + withinMs,
            name,
        }));
        this.#taken = [...running, ...own];
        return () => {
            this.#taken = this.#taken.filter((one) => !own.includes(one));
        };
    }
}

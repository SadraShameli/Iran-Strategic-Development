interface Count {
    readonly endsAt: number;
    readonly reads: number;
}

export class SessionLimit {
    #counts = new Map<string, Count>();
    readonly #most: number;
    #tidiedAt = 0;
    readonly #windowMs: number;

    constructor(most: number, windowMs: number) {
        this.#most = most;
        this.#windowMs = windowMs;
    }

    #tidy(now: number): void {
        if (now - this.#tidiedAt < this.#windowMs) return;
        this.#tidiedAt = now;
        this.#counts = new Map(
            [...this.#counts].filter(([, { endsAt }]) => endsAt > now),
        );
    }

    allows(key: string, now: number): boolean {
        this.#tidy(now);
        const known = this.#counts.get(key);
        const count =
            known === undefined || known.endsAt <= now
                ? { endsAt: now + this.#windowMs, reads: 0 }
                : known;
        if (count.reads >= this.#most) return false;
        this.#counts.set(key, { ...count, reads: count.reads + 1 });
        return true;
    }
}

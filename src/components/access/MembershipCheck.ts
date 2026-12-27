export enum Membership {
    Member = 'member',
    Unknown = 'unknown',
    Visitor = 'visitor',
}

const FIRST_PAUSE_MS = 2000;
const LONGEST_PAUSE_MS = 60_000;

export class MembershipCheck {
    #answer = Membership.Unknown;
    #isAsking = false;
    readonly #listeners = new Set<() => void>();
    #pause = FIRST_PAUSE_MS;
    #timer: ReturnType<typeof setTimeout> | undefined;

    readonly ask = async (): Promise<void> => {
        const isKnown = this.#answer !== Membership.Unknown;
        if (isKnown || this.#isAsking || this.#listeners.size === 0) return;
        clearTimeout(this.#timer);
        this.#isAsking = true;
        const answer = await askMembership();
        this.#isAsking = false;
        if (this.#listeners.size === 0) return;
        if (answer === Membership.Unknown) {
            this.#askLater();
            return;
        }
        this.#answer = answer;
        for (const listener of this.#listeners) listener();
    };

    readonly subscribe = (listener: () => void): (() => void) => {
        this.#listeners.add(listener);
        void this.ask();
        return () => {
            this.#listeners.delete(listener);
            if (this.#listeners.size === 0) this.#forget();
        };
    };

    #askLater(): void {
        this.#timer = setTimeout(() => {
            void this.ask();
        }, this.#pause);
        this.#pause = Math.min(this.#pause * 2, LONGEST_PAUSE_MS);
    }

    #forget(): void {
        clearTimeout(this.#timer);
        this.#answer = Membership.Unknown;
        this.#pause = FIRST_PAUSE_MS;
    }

    get current(): Membership {
        return this.#answer;
    }
}

async function askMembership(): Promise<Membership> {
    try {
        const { authClient } = await import('~/lib/access/authClient');
        const { data, error } = await authClient.getSession();
        if (error) return Membership.Unknown;
        return data === null ? Membership.Visitor : Membership.Member;
    } catch {
        return Membership.Unknown;
    }
}

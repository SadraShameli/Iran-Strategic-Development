export interface SendingLimits {
    readonly inTotal: number;
    readonly perAddress: number;
    readonly totalWindowMs: number;
    readonly windowMs: number;
    readonly withoutAddress: number;
}

interface Attempt {
    readonly address: null | string;
    readonly at: number;
}

export class SendingLimit {
    #attempts: readonly Attempt[] = [];
    readonly #limits: SendingLimits;

    constructor(limits: SendingLimits) {
        this.#limits = limits;
    }

    allows(address: null | string, now: number): boolean {
        const { inTotal, perAddress, totalWindowMs, windowMs, withoutAddress } =
            this.#limits;
        const counted = this.#attempts.filter(
            ({ at }) => now - at < totalWindowMs,
        );
        this.#attempts = counted;
        const own = counted.filter(
            (attempt) =>
                attempt.address === address && now - attempt.at < windowMs,
        );
        const share = address === null ? withoutAddress : perAddress;
        if (counted.length >= inTotal || own.length >= share) return false;
        this.#attempts = [...counted, { address, at: now }];
        return true;
    }

    giveBack(address: null | string, at: number): void {
        const index = this.#attempts.findIndex(
            (attempt) => attempt.address === address && attempt.at === at,
        );
        if (index !== -1) this.#attempts = this.#attempts.toSpliced(index, 1);
    }
}

import 'server-only';

export interface TurnRequest {
    readonly isUrgent?: boolean;
    readonly signal?: AbortSignal;
}

interface Waiting {
    readonly isUrgent: boolean;
    readonly start: () => void;
}

declare global {
    var typstTurns: TypstTurns | undefined;
}

export class TypstTurns {
    static shared(): TypstTurns {
        const typstTurns = globalThis.typstTurns ?? new TypstTurns();
        Object.assign(globalThis, { typstTurns });
        return typstTurns;
    }

    #isTaken = false;
    #waiting: readonly Waiting[] = [];

    #pass(): void {
        const next =
            this.#waiting.find(({ isUrgent }) => isUrgent) ?? this.#waiting[0];
        if (next === undefined) {
            this.#isTaken = false;
            return;
        }
        this.#leave(next);
        next.start();
    }

    #leave(waiting: Waiting): void {
        this.#waiting = this.#waiting.filter((other) => other !== waiting);
    }

    #turn({ isUrgent = false, signal }: TurnRequest): Promise<void> {
        return new Promise((resolve, reject) => {
            if (!this.#isTaken) {
                this.#isTaken = true;
                resolve();
                return;
            }
            const giveUp = (): void => {
                this.#leave(waiting);
                reject(new DOMException('Nobody waits any more', 'AbortError'));
            };
            const waiting = {
                isUrgent,
                start: () => {
                    signal?.removeEventListener('abort', giveUp);
                    resolve();
                },
            };
            signal?.addEventListener('abort', giveUp, { once: true });
            this.#waiting = [...this.#waiting, waiting];
        });
    }

    async take<T>(request: TurnRequest, work: () => Promise<T>): Promise<T> {
        request.signal?.throwIfAborted();
        await this.#turn(request);
        try {
            return await work();
        } finally {
            this.#pass();
        }
    }
}

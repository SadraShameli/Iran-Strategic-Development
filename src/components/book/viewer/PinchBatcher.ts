import type { ClientPoint } from '~/components/book/viewer/types';

export interface FrameScheduler {
    cancel(handle: number): void;
    request(callback: () => void): number;
}

type PinchListener = (factor: number, origin: ClientPoint) => void;

export const animationFrames: FrameScheduler = {
    cancel: (handle) => {
        cancelAnimationFrame(handle);
    },
    request: (callback) => requestAnimationFrame(callback),
};

export class PinchBatcher {
    readonly #apply: PinchListener;
    #factor = 1;
    #frame: null | number = null;
    #origin: ClientPoint | null = null;
    readonly #scheduler: FrameScheduler;

    constructor(apply: PinchListener, scheduler: FrameScheduler) {
        this.#apply = apply;
        this.#scheduler = scheduler;
    }

    #flush(): void {
        const factor = this.#factor;
        const origin = this.#origin;
        this.#reset();
        if (origin) this.#apply(factor, origin);
    }

    #reset(): void {
        this.#factor = 1;
        this.#frame = null;
        this.#origin = null;
    }

    add(factor: number, origin: ClientPoint): void {
        this.#factor *= factor;
        this.#origin = origin;
        this.#frame ??= this.#scheduler.request(() => {
            this.#flush();
        });
    }

    dispose(): void {
        if (this.#frame !== null) this.#scheduler.cancel(this.#frame);
        this.#reset();
    }
}

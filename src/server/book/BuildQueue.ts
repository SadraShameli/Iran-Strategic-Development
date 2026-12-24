import 'server-only';

import type { BuildInfo } from '~/lib/book/snapshot';

export class BuildQueue {
    #current: null | Promise<BuildInfo> = null;
    #next: null | Promise<BuildInfo> = null;

    async #runAfter(
        previous: null | Promise<BuildInfo>,
        build: () => Promise<BuildInfo>,
    ): Promise<BuildInfo> {
        await Promise.allSettled([previous]);
        const running = this.#next;
        this.#current = running;
        this.#next = null;
        try {
            return await build();
        } finally {
            if (this.#current === running) this.#current = null;
        }
    }

    get isBusy(): boolean {
        return this.#current !== null || this.#next !== null;
    }

    request(build: () => Promise<BuildInfo>): Promise<BuildInfo> {
        this.#next ??= this.#runAfter(this.#current, build);
        return this.#next;
    }
}

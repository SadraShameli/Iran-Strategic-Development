import type { ThumbnailTask } from '~/components/book/viewer/types';

interface Job {
    isDone: boolean;
    readonly start: StartRender;
    task: null | ThumbnailTask;
}

type StartRender = () => ThumbnailTask;

export class ThumbnailScheduler {
    readonly #limit: number;
    readonly #queue: Job[] = [];
    #running = 0;

    constructor(limit: number) {
        this.#limit = limit;
    }

    #finish(job: Job): void {
        job.isDone = true;
        this.#running -= 1;
        this.#pump();
    }

    #pump(): void {
        while (this.#running < this.#limit) {
            const job = this.#queue.shift();
            if (!job) return;
            this.#running += 1;
            job.task = job.start();
            void this.#settle(job, job.task);
        }
    }

    async #settle(job: Job, task: ThumbnailTask): Promise<void> {
        try {
            await task.promise;
        } catch {
        } finally {
            this.#finish(job);
        }
    }

    schedule(start: StartRender): () => void {
        const job: Job = { isDone: false, start, task: null };
        this.#queue.push(job);
        this.#pump();
        return () => {
            const index = this.#queue.indexOf(job);
            if (index === -1) {
                if (!job.isDone) job.task?.cancel();
                return;
            }
            this.#queue.splice(index, 1);
        };
    }
}

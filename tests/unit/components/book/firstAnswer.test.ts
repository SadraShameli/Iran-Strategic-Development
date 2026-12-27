import { describe, expect, it } from 'vitest';

import { firstAnswer } from '~/components/book/viewer/firstAnswer';

function startedWorker(): EventTarget & Worker {
    return new EventTarget() as EventTarget & Worker;
}

describe('the first answer of a worker', () => {
    it('says that its script has arrived', async () => {
        const worker = startedWorker();
        const answer = firstAnswer(worker);

        worker.dispatchEvent(new Event('message'));

        await expect(answer).resolves.toBeUndefined();
    });

    it('is a failure when its script did not arrive', async () => {
        const worker = startedWorker();
        const answer = firstAnswer(worker);

        worker.dispatchEvent(new Event('error'));

        await expect(answer).rejects.toThrow('did not start');
    });

    it('is not taken back by a later error', async () => {
        const worker = startedWorker();
        const answer = firstAnswer(worker);

        worker.dispatchEvent(new Event('message'));
        worker.dispatchEvent(new Event('error'));

        await expect(answer).resolves.toBeUndefined();
    });
});

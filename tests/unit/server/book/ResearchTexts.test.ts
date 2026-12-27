import { beforeEach, describe, expect, it, vi } from 'vitest';
import { researchFixture } from '~tests/unit/lib/book/research/researchFixtures';

import type { Queries } from '~/server/db';

import { ResearchTexts } from '~/server/book/ResearchTexts';

const LINES = 2000;
const LONG = researchFixture(
    'فنلاند.docx',
    Array.from({ length: LINES }, () => 'باغ و خاک\n').join('\n'),
);

describe('ResearchTexts', () => {
    let version: string;
    let reads: number;
    let answer: () => Promise<{ id: string; text: string }[]>;
    let texts: ResearchTexts;

    beforeEach(() => {
        version = 'first';
        reads = 0;
        answer = () => Promise.resolve([{ id: LONG.id, text: LONG.text }]);
        const database = {
            select: (fields: object) => ({
                from: () => {
                    if ('importedAt' in fields) {
                        return Promise.resolve([
                            { documents: 1, importedAt: version },
                        ]);
                    }
                    reads += 1;
                    return answer();
                },
            }),
        };
        texts = new ResearchTexts(database as unknown as Queries);
    });

    it('shares the work between searches that come at the same moment', async () => {
        const [first, second] = await Promise.all([texts.load(), texts.load()]);

        expect(first).toBe(second);
        expect(first[0]?.lineNumbers).toHaveLength(LINES);
        expect(reads).toBe(1);

        version = 'second';
        await expect(texts.load()).resolves.not.toBe(first);
        expect(reads).toBe(2);
    });

    it('goes on for the others when the first visitor leaves', async () => {
        const visit = new AbortController();
        const left = texts.load(visit.signal);
        const stayed = texts.load();
        visit.abort();

        await expect(left).rejects.toMatchObject({ name: 'AbortError' });
        await expect(stayed).resolves.toHaveLength(1);
        expect(reads).toBe(1);
    });

    it('lets other requests through while it reads one long document', async () => {
        let time = 0;
        const clock = vi.spyOn(performance, 'now').mockImplementation(() => {
            time += 1;
            return time;
        });
        let isReady = false;
        let others = 0;
        const answerOthers = (): void => {
            if (isReady) return;
            others += 1;
            setImmediate(answerOthers);
        };
        setImmediate(answerOthers);

        await texts.load();
        isReady = true;
        clock.mockRestore();

        expect(others).toBeGreaterThan(10);
    });

    it('reads again after a failure, also when nobody waited for it any more', async () => {
        const visit = new AbortController();
        const works = answer;
        answer = () => {
            visit.abort();
            return Promise.reject(new Error('connection lost'));
        };
        await expect(texts.load(visit.signal)).rejects.toThrow(
            'connection lost',
        );

        answer = works;
        await expect(texts.load()).resolves.toHaveLength(1);
        expect(reads).toBe(2);
    });
});

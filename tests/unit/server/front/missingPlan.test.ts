import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { manuscriptOf } from '~tests/unit/server/book/manuscriptFixtures';

const MINUTE = 60_000;
const NOW = Date.UTC(2026, 11, 24);
const GARDEN = `title: باغ
contents:
    - part: خاک و آب
      chapters:
          - planned: آبیاری
`;
const LOOSE = `title: باغ
contents:
    - planned: آبیاری
`;

async function load() {
    vi.resetModules();
    const [{ ContentStore }, { ResearchLibrary }, front] = await Promise.all([
        import('~/server/book/ContentStore'),
        import('~/server/book/ResearchLibrary'),
        import('~/server/front/readFrontPlan'),
    ]);
    vi.spyOn(ResearchLibrary.prototype, 'counts').mockResolvedValue({
        countries: 0,
        documents: 0,
    });
    return {
        manuscript: vi.spyOn(ContentStore.prototype, 'titles'),
        readFrontPlan: front.readFrontPlan,
    };
}

describe('readFrontPlan without a plan', () => {
    let manuscript: Awaited<ReturnType<typeof load>>['manuscript'];
    let readFrontPlan: Awaited<ReturnType<typeof load>>['readFrontPlan'];

    beforeEach(async () => {
        vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
        vi.spyOn(console, 'error').mockReturnValue();
        ({ manuscript, readFrontPlan } = await load());
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.resetModules();
    });

    it.each([
        ['the database is empty', null],
        ['the book has no parts yet', LOOSE],
    ])('gives none when %s', async (_, manifest) => {
        manuscript.mockResolvedValue(manuscriptOf(manifest));

        await expect(readFrontPlan()).resolves.toBeNull();
    });

    it('gives none when the database never answered', async () => {
        manuscript.mockRejectedValue(new Error('connection refused'));

        await expect(readFrontPlan()).resolves.toBeNull();
    });

    it('forgets the plan when the book was emptied, not when a read fails', async () => {
        manuscript.mockResolvedValueOnce(manuscriptOf(GARDEN));
        await expect(readFrontPlan()).resolves.toMatchObject({
            parts: [{ title: 'خاک و آب' }],
        });

        vi.setSystemTime(NOW + MINUTE);
        manuscript.mockRejectedValueOnce(new Error('connection refused'));
        await expect(readFrontPlan()).resolves.not.toBeNull();
        await vi.waitFor(() => {
            expect(console.error).toHaveBeenCalledOnce();
        });

        manuscript.mockResolvedValue(manuscriptOf(null));
        await expect(readFrontPlan()).resolves.not.toBeNull();
        await vi.waitFor(async () => {
            await expect(readFrontPlan()).resolves.toBeNull();
        });
    });
});

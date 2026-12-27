import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { manuscriptOf } from '~tests/unit/server/book/manuscriptFixtures';

import type { readFrontPlan as ReadFrontPlan } from '~/server/front/readFrontPlan';

const MINUTE = 60_000;
const PATIENCE_MS = 3000;
const NOW = Date.UTC(2026, 11, 24);
const MANIFEST = `title: باغ
contents:
    - start.md
    - planned: تقویم باغبان
      titles: { en: Calendar }
    - note: یادداشت
      file: note.md
    - part: خاک و آب
      titles: { nl: Grond en water }
      chapters:
          - file: soil.md
            titles: { en: Leaf mould }
          - planned: آبیاری
          - planned: true
          - untitled.md
    - planned: پس از برداشت
`;
const CHAPTERS = {
    'note.md': '# بذر\n',
    'soil.md': 'پیش از عنوان\n\n#  خاک برگ \n\n## بخش\n',
    'start.md': '# پیش از کاشت\n',
    'untitled.md': '## فقط بخش\n',
};
const COUNTS = { countries: 2, documents: 3 };
const PLAN = {
    ...COUNTS,
    looseChapters: [
        { isWritten: true, partsBefore: 0, title: 'پیش از کاشت' },
        {
            isWritten: false,
            partsBefore: 0,
            title: 'تقویم باغبان',
            titles: { en: 'Calendar' },
        },
        { isWritten: false, partsBefore: 1, title: 'پس از برداشت' },
    ],
    parts: [
        {
            chapters: [
                {
                    isWritten: true,
                    title: 'خاک برگ',
                    titles: { en: 'Leaf mould' },
                },
                { isWritten: false, title: 'آبیاری' },
            ],
            title: 'خاک و آب',
            titles: { nl: 'Grond en water' },
        },
    ],
};

async function load() {
    vi.resetModules();
    const [{ ContentStore }, { ResearchLibrary }, front] = await Promise.all([
        import('~/server/book/ContentStore'),
        import('~/server/book/ResearchLibrary'),
        import('~/server/front/readFrontPlan'),
    ]);
    return {
        counts: vi
            .spyOn(ResearchLibrary.prototype, 'counts')
            .mockResolvedValue(COUNTS),
        manuscript: vi
            .spyOn(ContentStore.prototype, 'titles')
            .mockResolvedValue(manuscriptOf(MANIFEST, CHAPTERS)),
        readFrontPlan: front.readFrontPlan,
    };
}

describe('readFrontPlan', () => {
    let counts: Awaited<ReturnType<typeof load>>['counts'];
    let manuscript: Awaited<ReturnType<typeof load>>['manuscript'];
    let readFrontPlan: typeof ReadFrontPlan;

    beforeEach(async () => {
        vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
        vi.spyOn(console, 'error').mockReturnValue();
        ({ counts, manuscript, readFrontPlan } = await load());
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.resetModules();
    });

    it('shows the titles of the written and planned chapters and counts the research', async () => {
        await expect(readFrontPlan()).resolves.toEqual(PLAN);
    });

    it('shows no plan of a book without parts', async () => {
        manuscript.mockResolvedValue(
            manuscriptOf('title: باغ\ncontents:\n    - start.md\n', CHAPTERS),
        );

        await expect(readFrontPlan()).resolves.toBeNull();
    });

    it('counts no research before the first research import', async () => {
        const none = { countries: 0, documents: 0 };
        counts.mockResolvedValue(none);

        await expect(readFrontPlan()).resolves.toEqual({ ...PLAN, ...none });
    });

    it('has no plan before the first import', async () => {
        manuscript.mockResolvedValue(manuscriptOf(null));

        await expect(readFrontPlan()).resolves.toBeNull();
    });

    it('asks the database once a minute, however many visitors come', async () => {
        await Promise.all([readFrontPlan(), readFrontPlan()]);
        vi.setSystemTime(NOW + MINUTE - 1);
        await readFrontPlan();
        expect(manuscript).toHaveBeenCalledOnce();

        vi.setSystemTime(NOW + MINUTE);
        manuscript.mockResolvedValue(manuscriptOf(null));

        await expect(
            Promise.all([readFrontPlan(), readFrontPlan()]),
        ).resolves.toEqual([PLAN, PLAN]);
        await vi.waitFor(async () => {
            await expect(readFrontPlan()).resolves.toBeNull();
        });
        expect(manuscript).toHaveBeenCalledTimes(2);
    });

    it.each([
        ['a plan', manuscriptOf(MANIFEST, CHAPTERS), PLAN],
        ['no book', manuscriptOf(null), null],
    ])(
        'gives an old answer of %s at once, however slow the database is',
        async (_, stored, plan) => {
            manuscript.mockResolvedValueOnce(stored);
            await readFrontPlan();
            vi.setSystemTime(NOW + MINUTE);
            manuscript.mockReturnValue(new Promise(() => null));
            const started = performance.now();

            await expect(readFrontPlan()).resolves.toEqual(plan);

            expect(performance.now() - started).toBeLessThan(PATIENCE_MS / 2);
            expect(manuscript).toHaveBeenCalledTimes(2);
        },
    );

    it('keeps the last plan when the database or book.yml fails, and tries again', async () => {
        await readFrontPlan();
        vi.setSystemTime(NOW + MINUTE);
        manuscript.mockRejectedValueOnce(new Error('connection refused'));
        await expect(readFrontPlan()).resolves.toEqual(PLAN);
        await vi.waitFor(() => {
            expect(console.error).toHaveBeenCalledOnce();
        });
        manuscript.mockResolvedValueOnce(manuscriptOf('title: [\n'));
        await expect(readFrontPlan()).resolves.toEqual(PLAN);
        await vi.waitFor(() => {
            expect(console.error).toHaveBeenCalledTimes(2);
        });

        manuscript.mockResolvedValue(manuscriptOf(null));

        await expect(readFrontPlan()).resolves.toEqual(PLAN);
        await vi.waitFor(async () => {
            await expect(readFrontPlan()).resolves.toBeNull();
        });
    });

    it('opens the front page without a plan when the database never answered', async () => {
        manuscript.mockRejectedValue(new Error('connection refused'));

        await expect(readFrontPlan()).resolves.toBeNull();
    });

    it(
        'does not keep a visitor waiting for a slow database',
        async () => {
            const { promise, resolve } =
                Promise.withResolvers<ReturnType<typeof manuscriptOf>>();
            manuscript.mockReturnValue(promise);
            const started = performance.now();

            await expect(readFrontPlan()).resolves.toBeNull();
            expect(performance.now() - started).toBeLessThan(2 * PATIENCE_MS);

            resolve(manuscriptOf(MANIFEST, CHAPTERS));
            await expect(readFrontPlan()).resolves.toEqual(PLAN);
            expect(manuscript).toHaveBeenCalledOnce();
        },
        3 * PATIENCE_MS,
    );
});

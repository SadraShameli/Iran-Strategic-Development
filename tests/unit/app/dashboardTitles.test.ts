import type { Metadata } from 'next';
import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { sampleSnapshot } from '~tests/unit/components/fixtures';

import { isolated } from '~/lib/i18n/bidi';
import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

type Query = Record<string, string | string[] | undefined>;

const readSnapshot = vi.hoisted(() => vi.fn());
const readResearchTitle = vi.hoisted(() => vi.fn());

vi.mock('next/headers', () => ({
    cookies: () => Promise.resolve(new Map()),
    headers: () => Promise.resolve(new Headers({ cookie: 'session=false' })),
}));
vi.mock('next-intl/server', () => ({
    getLocale: () => Promise.resolve(Locale.English),
    getTranslations: (namespace: 'book' | 'editor' | 'research' | 'search') =>
        Promise.resolve(textIn(Locale.English, namespace)),
}));
vi.mock('~/app/api/book/http', () => ({
    bookStore: () => Promise.resolve({ read: readSnapshot }),
}));
vi.mock('~/app/api/research/library', () => ({
    researchLibrary: { title: readResearchTitle },
}));

vi.resetModules();
const { getSession, SIGNED_IN } = await import('~tests/stubs/betterAuth');
const PAGES = {
    book: await import('~/app/[locale]/(dashboard)/book/(view)/page'),
    edit: await import('~/app/[locale]/(dashboard)/edit/(view)/page'),
    research: await import('~/app/[locale]/(dashboard)/research/(view)/page'),
    search: await import('~/app/[locale]/(dashboard)/search/(view)/page'),
};

afterAll(() => {
    vi.resetModules();
});

async function titleOf(page: keyof typeof PAGES, query: Query) {
    const { title }: Metadata = await PAGES[page].generateMetadata({
        params: Promise.resolve({ locale: Locale.English }),
        searchParams: Promise.resolve(query),
    });
    return title;
}

const PRIVATE_PAGES = [
    ['book', { page: '45' }, 'Book'],
    ['book', { chapter: '6' }, 'Book'],
    ['edit', { file: 'content/book/part-2/vision.md' }, 'Editor'],
    ['research', { doc: 'rc/p18-rc04' }, 'Research'],
] as const;

beforeEach(() => {
    readSnapshot.mockReset().mockResolvedValue(sampleSnapshot());
    readResearchTitle.mockReset().mockResolvedValue('آموزش در ژاپن');
});

afterEach(() => {
    getSession.mockResolvedValue(SIGNED_IN);
});

describe('the title in the browser tab', () => {
    it.each(PRIVATE_PAGES)(
        'tells a visitor with a false cookie nothing about %s %j',
        async (page, query, title) => {
            getSession.mockResolvedValue(null);

            await expect(titleOf(page, query)).resolves.toBe(title);
            expect(readSnapshot).not.toHaveBeenCalled();
            expect(readResearchTitle).not.toHaveBeenCalled();
        },
    );

    it.each([
        [
            'book',
            { page: '45' },
            `${isolated('Chapter 7')}: ${isolated('برداشت محصول')}`,
            'Book',
        ],
        [
            'book',
            { chapter: '6' },
            `${isolated('Chapter 6')}: ${isolated('پشت‌بام سبز شهر')}`,
            'Book',
        ],
        [
            'edit',
            { file: 'content/book/part-2/vision.md' },
            `${isolated('Chapter 6')}: ${isolated('پشت‌بام سبز شهر')}`,
            'Editor',
        ],
        [
            'edit',
            { file: 'content/book/book.yml' },
            'Order of the book',
            'Editor',
        ],
        ['research', { doc: 'rc/p18-rc04' }, 'آموزش در ژاپن', 'Research'],
        ['search', { q: ' عدالت ' }, 'عدالت', 'Search'],
    ] as const)(
        'begins for a member in %s %j with the open text',
        async (page, query, name, route) => {
            await expect(titleOf(page, query)).resolves.toBe(
                `${isolated(name)} · ${route}`,
            );
        },
    );

    it.each([
        ['book', {}, 'Book'],
        ['edit', {}, 'Editor'],
        ['edit', { file: 'content/book/loose.md' }, 'Editor'],
        ['research', { doc: ' ' }, 'Research'],
        ['search', { q: ' ' }, 'Search'],
    ] as const)('names only the page in %s %j', async (page, query, title) => {
        await expect(titleOf(page, query)).resolves.toBe(title);
    });
});

describe('the name of a page', () => {
    it.each(LOCALES)(
        'is the same in the tab and in the header in %s',
        (locale) => {
            const navigation = textIn(locale, 'dashboard.navigation');

            expect([
                textIn(locale, 'book')('title'),
                textIn(locale, 'editor')('title'),
                textIn(locale, 'overview')('title'),
                textIn(locale, 'research')('title'),
                textIn(locale, 'search')('title'),
            ]).toEqual([
                navigation('book'),
                navigation('editor'),
                navigation('overview'),
                navigation('research'),
                navigation('search'),
            ]);
        },
    );
});

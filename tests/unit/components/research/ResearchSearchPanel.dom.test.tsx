import { afterEach, describe, expect, it, vi } from 'vitest';
import { goTo } from '~tests/stubs/addressBar';
import {
    click,
    mount,
    type Mounted,
    press,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import type { ResearchSearchState } from '~/hooks/useResearchSearch';
import type { ResearchSearchResult } from '~/lib/book/research/researchSearch';

import { ListPlace } from '~/components/research/ResearchDocuments';
import {
    ResearchSearchPanel,
    type ResearchSearchPanelProps,
} from '~/components/research/ResearchSearchPanel';
import { LoadState } from '~/hooks/useLoaded';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { FailureKind } from '~/lib/request/requestFailure';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const LOADING: ResearchSearchState = {
    isPending: false,
    reload: vi.fn(),
    settled: { mode: MatchMode.Substring, query: 'باغچه' },
    state: LoadState.Loading,
};

const PLAIN = {
    isPending: false,
    reload: vi.fn(),
    settled: { mode: MatchMode.Substring, query: 'باغچه' },
};

const FOUND: ResearchSearchResult = {
    documents: [
        {
            hits: [
                {
                    line: 11,
                    snippet: [
                        { match: true, text: 'باغچه' },
                        { match: false, text: ' در فنلاند' },
                    ],
                },
                {
                    line: 13,
                    snippet: [
                        { match: false, text: 'باغبانان ' },
                        { match: true, text: 'باغچه‌ای' },
                    ],
                },
            ],
            id: 'countries/finland',
            kind: DocumentKind.Country,
            lineCount: 4,
            matchCount: 5,
            title: 'فنلاند',
        },
        {
            hits: [{ line: 9, snippet: [{ match: true, text: 'باغچه' }] }],
            id: 'rc/p16-rc02',
            kind: DocumentKind.Rc,
            lineCount: 1,
            matchCount: 1,
            title: 'P16-RC02',
        },
    ],
    isComplete: true,
    matchCount: 6,
};

const READY: ResearchSearchState = {
    ...PLAIN,
    state: LoadState.Ready,
    value: FOUND,
};

function options(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>('[role="option"]')];
}

function searchBox(): HTMLInputElement | null {
    return document.querySelector('input[role="combobox"]');
}

describe('ResearchSearchPanel', () => {
    let view: Mounted | undefined;

    function render(
        overrides: Partial<ResearchSearchPanelProps> = {},
    ): ResearchSearchPanelProps {
        const props: ResearchSearchPanelProps = {
            mode: MatchMode.Substring,
            onModeChange: vi.fn(),
            onOpen: vi.fn(),
            onQueryChange: vi.fn(),
            opened: null,
            place: ListPlace.Page,
            query: 'باغچه',
            search: READY,
            ...overrides,
        };
        view = mount(<ResearchSearchPanel {...props} />);
        return props;
    }

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        goTo('');
        vi.unstubAllGlobals();
    });

    it('groups hits by document with lines, counts and marked words', () => {
        render();

        expect(textOf(document.body)).toContain('6 matches in 2 documents');
        expect(
            [
                ...document.querySelectorAll(
                    '[aria-label="Search results"] [role="group"]',
                ),
            ].map((group) => group.getAttribute('aria-label')),
        ).toEqual(['فنلاند', 'P16-RC02']);
        expect(options()).toHaveLength(6);
        expect(textOf(options()[0])).toBe('فنلاند5 matches');
        expect(options()[0]?.getAttribute('href')).toBe(
            options()[1]?.getAttribute('href'),
        );
        expect(textOf(options()[1])).toContain('Line 11');
        expect(options()[1]?.querySelector('mark')?.textContent).toBe('باغچه');
        expect(textOf(document.body)).toContain('Show 2 more lines');
        expect(options()[2]?.getAttribute('href')).toBe(
            `/research?doc=countries/finland&line=13&q=${encodeURIComponent('باغچه')}`,
        );
    });

    it('moves through documents and lines with the arrow keys and opens one with Enter', () => {
        Element.prototype.scrollIntoView = vi.fn();
        const props = render();

        for (let step = 0; step < 5; step += 1) press(searchBox(), 'ArrowDown');

        expect(options()[5]?.getAttribute('aria-selected')).toBe('true');
        expect(searchBox()?.getAttribute('aria-activedescendant')).toBe(
            options()[5]?.id,
        );

        press(searchBox(), 'Enter');

        expect(props.onOpen).toHaveBeenCalledWith(
            `/research?doc=rc/p16-rc02&line=9&q=${encodeURIComponent('باغچه')}`,
        );
    });

    it('shows a loading shape and no old results while the word is new', () => {
        for (const search of [{ ...READY, isPending: true }, LOADING]) {
            render({ query: 'گلدان', search });

            expect(options()).toHaveLength(0);
            expect(textOf(document.body)).not.toContain('6 matches');
            expect(
                document.querySelector(
                    '[aria-label="Searching the documents"]',
                ),
            ).not.toBeNull();
            view?.unmount();
        }
    });

    it('puts the line number on the side where the text of the hit begins', () => {
        const english = {
            hits: [
                { line: 7, snippet: [{ match: true, text: 'garden' }] },
                { line: 9, snippet: [{ match: true, text: 'باغچه' }] },
            ],
            id: 'countries/finland',
            kind: DocumentKind.Country,
            lineCount: 2,
            matchCount: 2,
            title: 'فنلاند',
        };
        render({
            search: { ...READY, value: { ...FOUND, documents: [english] } },
        });

        expect(
            options()
                .slice(1)
                .map(({ dir }) => dir),
        ).toEqual(['ltr', 'rtl']);
    });

    it('reads more lines of one document on request', async () => {
        const asked: string[] = [];
        vi.stubGlobal('fetch', async (url: string) => {
            asked.push(url);
            const [finland] = FOUND.documents;
            return Response.json({
                documents: [
                    {
                        ...finland,
                        hits: [17, 21].map((line) => ({
                            line,
                            snippet: [{ match: true, text: 'باغچه' }],
                        })),
                    },
                ],
                isComplete: true,
                matchCount: 5,
            });
        });
        render();

        click(options()[3] ?? null);
        await settle();

        const query = new URL(asked[0] ?? '', 'http://localhost').searchParams;
        expect([query.get('id'), query.get('after')]).toEqual([
            'countries/finland',
            '13',
        ]);
        expect(textOf(options()[4])).toContain('Line 21');
        expect(textOf(document.body)).not.toContain('more line');
    });

    it('advises another mode only when there is a wider one', () => {
        const nothing = {
            ...READY,
            value: { documents: [], isComplete: true, matchCount: 0 },
        };
        render({ search: nothing });
        expect(textOf(document.body)).toContain('fewer words.');
        expect(textOf(document.body)).not.toContain('Contains mode');
        expect(textOf(document.body)).not.toContain('0 matches');
        view?.unmount();

        render({ mode: MatchMode.Exact, search: nothing });
        expect(textOf(document.body)).toContain('search with Contains');
    });

    it('changes the match mode', () => {
        const props = render();

        click(document.querySelector('button[aria-label="Exact"]'));

        expect(props.onModeChange).toHaveBeenCalledWith(MatchMode.Exact);
    });

    it('invites a search, reports no matches, a missing archive and failures', () => {
        render({ query: '' });
        expect(textOf(document.body)).toContain(
            'Search in the texts of all documents',
        );
        view?.unmount();

        render({
            search: {
                ...READY,
                value: {
                    documents: [],
                    isComplete: true,
                    matchCount: 0,
                },
            },
        });
        expect(textOf(document.body)).toContain('Nothing found');
        view?.unmount();

        render({
            search: { ...PLAIN, state: LoadState.Missing },
        });
        expect(textOf(document.body)).toContain(
            'There are no research documents yet',
        );
        view?.unmount();

        const reload = vi.fn();
        render({
            search: {
                ...PLAIN,
                failure: { detail: 'HTTP 500', kind: FailureKind.Broken },
                reload,
                state: LoadState.Failed,
            },
        });
        expect(textOf(document.body)).toContain(
            'Something went wrong on the website.',
        );
        expect(textOf(document.body)).not.toContain('internet connection');
        click(
            [...document.querySelectorAll('button')].find(
                (button) => textOf(button) === 'Try again',
            ) ?? null,
        );
        expect(reload).toHaveBeenCalledTimes(1);
    });
});

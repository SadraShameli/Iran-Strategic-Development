import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ResearchSearchState } from '~/hooks/useResearchSearch';

import {
    ResearchSearchPanel,
    type ResearchSearchPanelProps,
} from '~/components/research/ResearchSearchPanel';
import { LoadStatus } from '~/hooks/useResearchJson';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { MatchMode } from '~/lib/book/search/PersianPattern';

import { click, mount, type Mounted, press, textOf } from '../dom';

const READY: ResearchSearchState = {
    data: {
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
                matchCount: 5,
                title: 'فنلاند',
            },
            {
                hits: [{ line: 9, snippet: [{ match: true, text: 'باغچه' }] }],
                id: 'rc/p16-rc02',
                kind: DocumentKind.Rc,
                matchCount: 1,
                title: 'P16-RC02',
            },
        ],
        elapsedMs: 42,
        isComplete: true,
        matchCount: 6,
    },
    isPending: false,
    isSignedOut: false,
    reload: vi.fn(),
    settled: { mode: MatchMode.Substring, query: 'باغچه' },
    status: LoadStatus.Ready,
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
    });

    it('groups hits by document with lines, counts and marked words', () => {
        render();

        expect(textOf(document.body)).toContain(
            '6 matches in 2 documents · 42 ms',
        );
        expect(
            [
                ...document.querySelectorAll(
                    '[aria-label="Search results"] [role="group"]',
                ),
            ].map((group) => group.getAttribute('aria-label')),
        ).toEqual(['فنلاند', 'P16-RC02']);
        expect(options()).toHaveLength(3);
        expect(textOf(options()[0])).toContain('Line 11');
        expect(options()[0]?.querySelector('mark')?.textContent).toBe('باغچه');
        expect(textOf(document.body)).toContain('3 more in this document');
        expect(options()[1]?.getAttribute('href')).toBe(
            `/research?doc=countries/finland&line=13&q=${encodeURIComponent('باغچه')}`,
        );
    });

    it('moves through hits with the arrow keys and opens one with Enter', () => {
        const props = render({ mode: MatchMode.WholeWord });

        press(searchBox(), 'ArrowDown');
        press(searchBox(), 'ArrowDown');

        expect(options()[2]?.getAttribute('aria-selected')).toBe('true');
        expect(searchBox()?.getAttribute('aria-activedescendant')).toBe(
            options()[2]?.id,
        );

        press(searchBox(), 'Enter');

        expect(props.onOpen).toHaveBeenCalledWith(
            `/research?doc=rc/p16-rc02&line=9&q=${encodeURIComponent('باغچه')}&mode=whole-word`,
        );
    });

    it('scrolls the results only when the active hit changes', () => {
        const scrollIntoView = vi.fn();
        Element.prototype.scrollIntoView = scrollIntoView;
        const props = render();
        const settled = scrollIntoView.mock.calls.length;

        view?.rerender(<ResearchSearchPanel {...props} />);
        view?.rerender(<ResearchSearchPanel {...props} />);

        expect(scrollIntoView).toHaveBeenCalledTimes(settled);

        press(searchBox(), 'ArrowDown');

        expect(scrollIntoView).toHaveBeenCalledTimes(settled + 1);
    });

    it('changes the match mode', () => {
        const props = render();

        click(document.querySelector('button[aria-label="Exact"]'));

        expect(props.onModeChange).toHaveBeenCalledWith(MatchMode.Exact);
    });

    it('invites a search, reports no matches, a missing archive and failures', () => {
        render({ query: '' });
        expect(textOf(document.body)).toContain('Search the research archive');
        view?.unmount();

        render({
            search: {
                ...READY,
                data: {
                    documents: [],
                    elapsedMs: 3,
                    isComplete: true,
                    matchCount: 0,
                },
            },
        });
        expect(textOf(document.body)).toContain('No matches');
        view?.unmount();

        render({
            search: { ...READY, data: null, status: LoadStatus.Missing },
        });
        expect(textOf(document.body)).toContain(
            'The archive is not imported yet',
        );
        view?.unmount();

        const reload = vi.fn();
        render({
            search: { ...READY, data: null, reload, status: LoadStatus.Failed },
        });
        click(
            [...document.querySelectorAll('button')].find(
                (button) => textOf(button) === 'Try again',
            ) ?? null,
        );
        expect(reload).toHaveBeenCalledTimes(1);
    });
});

import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { CopyCitationButton } from '~/components/research/CopyCitationButton';
import { ListPlace } from '~/components/research/ResearchDocuments';
import { RESEARCH_KIND_LABELS } from '~/components/research/researchKindLabels';
import { ResearchReader } from '~/components/research/ResearchReader';
import { ResearchSearchPanel } from '~/components/research/ResearchSearchPanel';
import { LoadState } from '~/hooks/useLoaded';
import type { ResearchSearchState } from '~/hooks/useResearchSearch';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

import { sampleDocument } from './researchSample';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

const FOUND: ResearchSearchState = {
    isPending: false,
    reload: vi.fn(),
    settled: { mode: MatchMode.Substring, query: 'باغچه' },
    state: LoadState.Ready,
    value: {
        documents: [
            {
                hits: [
                    { line: 1200, snippet: [{ match: true, text: 'باغچه' }] },
                ],
                id: 'countries/finland',
                kind: DocumentKind.Country,
                lineCount: 4,
                matchCount: 4,
                title: 'فنلاند',
            },
        ],
        isComplete: false,
        matchCount: 1234,
    },
};

describe('the research library in Persian', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    function panel(search: ResearchSearchState): void {
        view = mount(
            <ResearchSearchPanel
                mode={MatchMode.Substring}
                onModeChange={vi.fn()}
                onOpen={vi.fn()}
                onQueryChange={vi.fn()}
                opened={null}
                place={ListPlace.Page}
                query="باغچه"
                search={search}
            />,
            Locale.Persian,
        );
    }

    it.each(LOCALES)('gives every kind its own name (%s)', (locale) => {
        const t = textIn(locale, 'research');
        const names = Object.values(DocumentKind).map((kind) =>
            t(RESEARCH_KIND_LABELS[kind]),
        );

        expect(new Set(names).size).toBe(names.length);
    });

    it('summarises a search that stopped early', () => {
        panel(FOUND);

        expect(textOf(document.querySelector('[aria-live]'))).toBe(
            '۱٬۲۳۴ مورد در ۱ سند',
        );
        expect(textOf(document.body)).toContain('فقط بخشی از سندها');
        expect(
            textOf(document.querySelectorAll('[role="option"]')[1]),
        ).toContain('سطر ۱٬۲۰۰');
        expect(textOf(document.body)).toContain('نمایش ۳ سطر دیگر');
        expect(
            document.querySelector('button[aria-label="عین عبارت"]'),
        ).not.toBeNull();
    });

    it('copies the citation in Persian', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        view = mount(
            <CopyCitationButton
                id="countries/finland"
                placeNow={() => ({ line: 120, section: '۳. باغبانان' })}
                title="فنلاند"
            />,
            Locale.Persian,
        );

        expect(textOf(document.querySelector('button'))).toBe('کپی ارجاع');
        click(document.querySelector('button'));
        await act(async () => {
            await Promise.resolve();
        });

        expect(writeText).toHaveBeenCalledWith(
            `«فنلاند»، بند «۳. باغبانان»، ${globalThis.location.origin}/research?doc=countries/finland&line=120`,
        );
        expect(textOf(document.querySelector('button'))).toBe('کپی شد');
        expect(toasts.success).not.toHaveBeenCalled();
    });

    it.each([Locale.English, Locale.Persian])(
        'reads a document right to left whatever the interface (%s)',
        async (locale) => {
            const finland = sampleDocument();
            vi.stubGlobal('fetch', async () => Response.json(finland));
            view = mount(
                <ResearchReader
                    back={{ href: '/research', label: 'x' }}
                    entry={null}
                    highlight={null}
                    id="countries/finland"
                    isTocBeside={false}
                    neighbours={null}
                    onNavigate={vi.fn()}
                    onSearchClear={vi.fn()}
                    target={{ heading: null, line: null }}
                />,
                locale,
            );
            await vi.waitFor(async () => {
                await settle();
                expect(
                    document
                        .querySelector('h4')
                        ?.closest('[dir]')
                        ?.getAttribute('dir'),
                ).toBe('rtl');
            });
        },
    );
});

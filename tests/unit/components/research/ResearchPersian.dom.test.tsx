import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ResearchSearchState } from '~/hooks/useResearchSearch';

import { CopyCitationButton } from '~/components/research/CopyCitationButton';
import { RESEARCH_KIND_LABELS } from '~/components/research/researchKindLabels';
import { ResearchReader } from '~/components/research/ResearchReader';
import { ResearchSearchPanel } from '~/components/research/ResearchSearchPanel';
import { ResearchTree } from '~/components/research/ResearchTree';
import { LoadStatus } from '~/hooks/useResearchJson';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { KIND_HEADINGS } from '~/lib/book/corpus/researchArchive';
import { MatchMode } from '~/lib/book/search/PersianPattern';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

import { click, mount, type Mounted, textOf } from '../dom';
import { sampleDocument, sampleIndex } from './researchSample';

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

const FOUND: ResearchSearchState = {
    data: {
        documents: [
            {
                hits: [
                    { line: 1200, snippet: [{ match: true, text: 'باغچه' }] },
                ],
                id: 'countries/finland',
                kind: DocumentKind.Country,
                matchCount: 4,
                title: 'فنلاند',
            },
        ],
        elapsedMs: 42,
        isComplete: false,
        matchCount: 1234,
    },
    isPending: false,
    isSignedOut: false,
    reload: vi.fn(),
    settled: { mode: MatchMode.Substring, query: 'باغچه' },
    status: LoadStatus.Ready,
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
                query="باغچه"
                search={search}
            />,
            Locale.Persian,
        );
    }

    function tree(status: LoadStatus): void {
        view = mount(
            <ResearchTree
                index={status === LoadStatus.Ready ? sampleIndex() : null}
                isSignedOut={false}
                onRetry={vi.fn()}
                selectedId="countries/finland"
                status={status}
            />,
            Locale.Persian,
        );
    }

    it('names every kind as the archive does in English', () => {
        const t = textIn(Locale.English, 'research');
        for (const kind of Object.values(DocumentKind)) {
            expect(t(RESEARCH_KIND_LABELS[kind])).toBe(KIND_HEADINGS[kind]);
        }
    });

    it('translates the kinds and counts of the tree', () => {
        tree(LoadStatus.Ready);

        expect(textOf(document.body)).toContain('۲ سند در ۲ دسته');
        expect(textOf(document.body)).toContain('مطالعه کشورها۱');
        expect(document.querySelector('ul')?.getAttribute('aria-label')).toBe(
            'مطالعه کشورها',
        );
    });

    it('turns the arrow of a closed kind toward the reading direction', () => {
        tree(LoadStatus.Ready);

        const arrow = document.querySelector('button svg.lucide-chevron-down');
        expect(arrow?.getAttribute('class')).toContain(
            'rtl:group-data-[state=closed]/kind:rotate-90',
        );
    });

    it('says in both places who can import the documents', () => {
        const hint = textIn(Locale.Persian, 'research')('archive.missingHint');
        tree(LoadStatus.Missing);
        expect(textOf(document.body)).toContain(hint);
        view?.unmount();

        panel({ ...FOUND, data: null, status: LoadStatus.Missing });
        expect(textOf(document.body)).toContain(hint);
    });

    it('summarises a search that stopped early', () => {
        panel(FOUND);

        expect(textOf(document.querySelector('[aria-live]'))).toBe(
            '۱٬۲۳۴ مورد در ۱ سند · ۴۲ میلی‌ثانیه · جست‌وجو زودتر متوقف شد، عبارت دقیق‌تری بنویسید',
        );
        expect(textOf(document.querySelector('[role="option"]'))).toContain(
            'سطر ۱٬۲۰۰',
        );
        expect(textOf(document.body)).toContain('۳ مورد دیگر در این سند');
        expect(
            document.querySelector('button[aria-label="عین عبارت"]'),
        ).not.toBeNull();
    });

    it('copies the same citation as in English', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        view = mount(
            <CopyCitationButton
                id="countries/finland"
                line={120}
                section="۳. باغبانان"
            />,
            Locale.Persian,
        );

        expect(textOf(document.querySelector('button'))).toBe('کپی ارجاع');
        click(document.querySelector('button'));
        await act(async () => {
            await Promise.resolve();
        });

        expect(writeText).toHaveBeenCalledWith(
            '`content/research/countries/finland.md:120`, section «۳. باغبانان»',
        );
        expect(toasts.success).toHaveBeenCalledWith(
            'ارجاع کپی شد',
            expect.anything(),
        );
    });

    it.each([Locale.English, Locale.Persian])(
        'reads a document right to left whatever the interface (%s)',
        async (locale) => {
            const finland = sampleDocument();
            vi.stubGlobal('fetch', async () => Response.json(finland));
            view = mount(
                <ResearchReader
                    highlight={null}
                    id="countries/finland"
                    kindLabel={null}
                    onNavigate={vi.fn()}
                    target={{ heading: null, line: null }}
                    words={1}
                />,
                locale,
            );
            await act(async () => {
                await Promise.resolve();
            });

            expect(
                document
                    .querySelector('h4')
                    ?.closest('[dir]')
                    ?.getAttribute('dir'),
            ).toBe('rtl');
            expect(textOf(document.body)).toContain(
                locale === Locale.English ? '1 word' : '۱ واژه',
            );
        },
    );

    it('isolates the id of a missing document', async () => {
        vi.stubGlobal('fetch', async () => Response.json({}, { status: 404 }));
        view = mount(
            <ResearchReader
                highlight={null}
                id="countries/japan"
                kindLabel={null}
                onNavigate={vi.fn()}
                target={{ heading: null, line: null }}
                words={null}
            />,
            Locale.Persian,
        );
        await act(async () => {
            await Promise.resolve();
        });

        expect(textOf(document.body)).toContain('سند پیدا نشد');
        expect(textOf(document.querySelector('bdi[dir="ltr"]'))).toBe(
            'countries/japan',
        );
    });
});

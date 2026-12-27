import { act } from 'react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { documentView } from '~/components/research/documentView';
import {
    FIRST_RENDER_MEASURE,
    type ReaderTarget,
} from '~/components/research/ResearchDocumentView';
import {
    ResearchReader,
    type ResearchReaderProps,
} from '~/components/research/ResearchReader';
import { SnapshotClient } from '~/components/snapshot/SnapshotClient';
import { SnapshotContext } from '~/components/snapshot/SnapshotProvider';
import { lineAnchor } from '~/lib/book/research/researchLocation';
import { MatchMode } from '~/lib/book/search/PersianPattern';

import { sampleDocument, sampleIndex } from './researchSample';

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

const FINLAND = sampleDocument();
const NO_TARGET: ReaderTarget = { heading: null, line: null };

const label = () =>
    textOf(document.querySelector('[role="toolbar"] [aria-live]'));

const current = () =>
    [...document.querySelectorAll('mark')].findIndex((mark) =>
        mark.matches('[data-current]'),
    );

describe('ResearchReader', () => {
    let view: Mounted | undefined;
    let fetched: string[] = [];
    const scrollIntoView = vi.fn();

    async function render(
        overrides: Partial<ResearchReaderProps> = {},
    ): Promise<void> {
        view = mount(
            <ResearchReader
                back={{ href: '/research', label: 'All documents' }}
                entry={sampleIndex().kinds[0]?.documents[0] ?? null}
                highlight={null}
                id="countries/finland"
                isTocBeside
                neighbours={null}
                onNavigate={vi.fn()}
                onSearchClear={vi.fn()}
                target={NO_TARGET}
                {...overrides}
            />,
        );
        await act(async () => {
            await Promise.resolve();
        });
    }

    function respondWith(status: number, body: unknown): void {
        vi.stubGlobal('fetch', async (url: string) => {
            fetched.push(url);
            return Response.json(body, { status });
        });
    }

    beforeAll(() => documentView.load());

    beforeEach(() => {
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
            600,
        );
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
            800,
        );
        fetched = [];
        scrollIntoView.mockReset();
        Element.prototype.scrollIntoView = scrollIntoView;
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        toasts.success.mockReset();
        toasts.error.mockReset();
    });

    it('renders the document with its heading list and measures the first render', async () => {
        respondWith(200, FINLAND);

        await render();

        expect(fetched).toEqual([
            '/api/research/document?id=countries%2Ffinland',
        ]);
        expect(textOf(document.querySelector('h2'))).toBe('فنلاند');
        expect(textOf(document.body)).toContain('Country studies');
        expect(textOf(document.body)).toContain('20 words');
        expect(textOf(document.querySelector('h4'))).toBe(
            'سنت باغچه‌ای فنلاند',
        );
        expect(
            textOf(
                document.querySelector('nav[aria-label="In this document"]'),
            ),
        ).toContain('سنت باغچه‌ای فنلاند');
        expect(
            performance.getEntriesByName(FIRST_RENDER_MEASURE).length,
        ).toBeGreaterThan(0);
    });

    it('jumps to a line and marks the search in the text', async () => {
        respondWith(200, FINLAND);

        await render({
            highlight: { mode: MatchMode.Substring, query: 'باغچه‌ای' },
            target: { heading: null, line: 13 },
        });

        expect(document.querySelector('[data-opened]')?.id).toBe(
            lineAnchor(13),
        );
        expect(scrollIntoView).toHaveBeenCalled();
        expect(
            [...document.querySelectorAll('mark')].map(
                (mark) => mark.textContent,
            ),
        ).toEqual(['باغچه‌ای', 'باغچه‌اي']);
        expect([label(), current()]).toEqual(['2 of 2', 1]);
    });

    it('opens the match on the line that was found inside a paragraph', async () => {
        respondWith(200, {
            ...FINLAND,
            body: 'باغ یک\\\nخاک\\\nباغ دو',
        });

        await render({
            highlight: { mode: MatchMode.Substring, query: 'باغ' },
            target: { heading: null, line: FINLAND.bodyStartLine + 2 },
        });

        expect([label(), current()]).toEqual(['2 of 2', 1]);
    });

    it('opens a search at the first match and steps through all of them', async () => {
        respondWith(200, FINLAND);
        await render({
            highlight: { mode: MatchMode.Substring, query: 'باغچه‌ای' },
        });
        expect([label(), current()]).toEqual(['1 of 2', 0]);

        click(document.querySelector('button[aria-label="Next match"]'));
        expect([label(), current()]).toEqual(['2 of 2', 1]);

        click(document.querySelector('button[aria-label="Next match"]'));
        expect([label(), current()]).toEqual(['1 of 2', 0]);
    });

    it('copies a citation that a person can read, and says so on the button', async () => {
        respondWith(200, FINLAND);
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText } });

        await render({
            target: { heading: 'سنت باغچه‌ای فنلاند', line: null },
        });
        click(document.querySelector('button[aria-label="Copy citation"]'));
        await act(async () => {
            await Promise.resolve();
        });

        expect(writeText).toHaveBeenCalledWith(
            `“فنلاند”, section “سنت باغچه‌ای فنلاند”, ${globalThis.location.origin}/en/research?doc=countries/finland&line=9`,
        );
        expect(
            document.querySelector('button[aria-label="Copied"]'),
        ).not.toBeNull();
        expect(toasts.success).not.toHaveBeenCalled();
    });

    it('says once that the login has ended, and goes on after a new login', async () => {
        const status = { document: 401, snapshot: 401 };
        vi.stubGlobal('fetch', async (url: string) => {
            fetched.push(url);
            return Response.json(FINLAND, { status: status.document });
        });
        const client = new SnapshotClient({
            buildingIntervalMs: 3_600_000,
            fetch: () =>
                Promise.resolve(
                    new Response(null, { status: status.snapshot }),
                ),
            idleIntervalMs: 3_600_000,
            url: '/api/book/snapshot',
            visibility: { isHidden: () => true, onChange: () => vi.fn() },
        });
        client.start();
        view = mount(
            <SnapshotContext value={client}>
                <ResearchReader
                    back={{ href: '/research', label: 'All documents' }}
                    entry={null}
                    highlight={null}
                    id="countries/finland"
                    isTocBeside
                    neighbours={null}
                    onNavigate={vi.fn()}
                    onSearchClear={vi.fn()}
                    target={NO_TARGET}
                />
            </SnapshotContext>,
        );
        await settle();

        expect(textOf(document.body)).toContain(
            'The document could not be opened',
        );
        expect(textOf(document.body)).not.toContain('Your login has ended');
        expect(textOf(document.body)).not.toContain('Try again');

        status.document = 200;
        status.snapshot = 404;
        await act(async () => {
            await client.refresh();
        });
        await settle();

        expect(fetched).toHaveLength(2);
        expect(textOf(document.querySelector('h2'))).toBe('فنلاند');
        client.stop();
    });

    it('says when the document does not exist', async () => {
        respondWith(404, { error: 'missing' });

        await render({ id: 'countries/japan' });

        expect(textOf(document.body)).toContain('Document not found');
        expect(textOf(document.querySelector('a[href="/research"]'))).toBe(
            'All documents',
        );
    });
});

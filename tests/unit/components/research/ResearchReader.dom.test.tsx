import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    FIRST_RENDER_MEASURE,
    type ReaderTarget,
} from '~/components/research/ResearchDocumentView';
import { lineAnchor } from '~/components/research/ResearchMarkdown';
import {
    ResearchReader,
    type ResearchReaderProps,
} from '~/components/research/ResearchReader';
import { MatchMode } from '~/lib/book/search/PersianPattern';

import { click, mount, type Mounted, textOf } from '../dom';
import { sampleDocument } from './researchSample';

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

const FINLAND = sampleDocument();
const NO_TARGET: ReaderTarget = { heading: null, line: null };

describe('ResearchReader', () => {
    let view: Mounted | undefined;
    let fetched: string[] = [];
    const scrollIntoView = vi.fn();

    async function render(
        overrides: Partial<ResearchReaderProps> = {},
    ): Promise<void> {
        view = mount(
            <ResearchReader
                highlight={null}
                id="countries/finland"
                kindLabel="Country studies"
                onNavigate={vi.fn()}
                target={NO_TARGET}
                words={20}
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

    it('asks for a document before one is chosen', async () => {
        await render({ id: null });

        expect(textOf(document.body)).toContain('Choose a research document');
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
            textOf(document.querySelector('nav[aria-label="Contents"]')),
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

        expect(
            document.querySelector(`#${lineAnchor(13)}`)?.className,
        ).toContain('ring-2');
        expect(scrollIntoView).toHaveBeenCalled();
        expect(
            [...document.querySelectorAll('mark')].map(
                (mark) => mark.textContent,
            ),
        ).toEqual(['باغچه‌ای', 'باغچه‌اي']);
    });

    it('copies a citation of the file and section', async () => {
        respondWith(200, FINLAND);
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText } });

        await render({
            target: { heading: 'سنت باغچه‌ای فنلاند', line: null },
        });
        click(
            [...document.querySelectorAll('button')].find(
                (button) => textOf(button) === 'Copy citation',
            ) ?? null,
        );
        await act(async () => {
            await Promise.resolve();
        });

        expect(writeText).toHaveBeenCalledWith(
            '`content/research/countries/finland.md:9`, section «سنت باغچه‌ای فنلاند»',
        );
        expect(toasts.success).toHaveBeenCalledWith(
            'Citation copied',
            expect.anything(),
        );
    });

    it('says when the document does not exist', async () => {
        respondWith(404, { error: 'missing' });

        await render({ id: 'countries/japan' });

        expect(textOf(document.body)).toContain('Document not found');
    });
});

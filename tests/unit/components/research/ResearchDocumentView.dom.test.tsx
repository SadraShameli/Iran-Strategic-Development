import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ResearchDocument } from '~/lib/book/research/researchDocument';
import type * as InlineModule from '~/lib/book/research/researchInline';

import {
    type ReaderTarget,
    ResearchDocumentView,
} from '~/components/research/ResearchDocumentView';
import { lineAnchor } from '~/components/research/ResearchMarkdown';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { inlineTokens } from '~/lib/book/research/researchInline';
import {
    chunkOfLine,
    layoutResearchDocument,
} from '~/lib/book/research/researchLayout';

import { click, mount, type Mounted, textOf } from '../dom';

vi.mock('~/lib/book/research/researchInline', async (importOriginal) => {
    const actual = await importOriginal<typeof InlineModule>();
    return { ...actual, inlineTokens: vi.fn(actual.inlineTokens) };
});

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock('sonner', () => ({ toast: toasts }));

const MARKERS = ['الفا', 'بتا', 'گاما'];
const FILLER = 'واژه '.repeat(60);

const BODY = MARKERS.flatMap((marker) =>
    Array.from({ length: 50 }, (_, section) =>
        [`## ${marker} ${String(section)}`, '', `${marker} ${FILLER}`, ''].join(
            '\n',
        ),
    ),
)
    .concat(['## تکراری', '', 'نخستین', '', '## تکراری', '', 'دومین', ''])
    .join('\n');

const RESEARCH: ResearchDocument = {
    body: BODY,
    bodyStartLine: 9,
    id: 'countries/finland',
    kind: DocumentKind.Country,
    source: 'فنلاند.docx',
    title: 'فنلاند',
};

const layout = layoutResearchDocument(BODY, 9);

function buttonNamed(name: string): HTMLButtonElement | null {
    return (
        [...document.querySelectorAll('button')].find(
            (button) => textOf(button) === name,
        ) ?? null
    );
}

function lineOf(text: string): number {
    const index = BODY.split('\n').indexOf(text);
    if (index === -1) throw new Error(`no line ${text}`);
    return index + 9;
}

function sourcesSince(count: number): string[] {
    return vi
        .mocked(inlineTokens)
        .mock.calls.slice(count)
        .map(([source]) => source);
}

describe('ResearchDocumentView', () => {
    let view: Mounted | undefined;

    function render(target: ReaderTarget): void {
        const element = (
            <ResearchDocumentView
                document={RESEARCH}
                highlight={null}
                kindLabel="Country studies"
                onNavigate={vi.fn()}
                target={target}
                words={10}
            />
        );
        if (view) {
            view.rerender(element);
        } else {
            view = mount(element);
        }
    }

    beforeEach(() => {
        Element.prototype.scrollIntoView = vi.fn();
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.unstubAllGlobals();
        toasts.success.mockReset();
    });

    it('has a document long enough to need several chunks', () => {
        expect(layout.chunks.length).toBeGreaterThanOrEqual(MARKERS.length);
    });

    it('re-renders only the chunks that gain or lose the target when navigating', () => {
        vi.stubGlobal('IntersectionObserver', undefined);
        render({ heading: null, line: null });
        const gamma = lineOf(`گاما ${FILLER}`);
        const before = vi.mocked(inlineTokens).mock.calls.length;

        render({ heading: null, line: gamma });

        const rendered = sourcesSince(before);
        const targetChunk = layout.chunks[chunkOfLine(layout, gamma)];
        const allowed = new Set(
            targetChunk?.groups.flatMap((group) =>
                'source' in group ? group.source : [],
            ),
        );
        expect(rendered.length).toBeGreaterThan(0);
        expect(rendered.filter((source) => !allowed.has(source))).toEqual([]);
        expect(layout.chunks.length - 1).toBeGreaterThan(0);
        expect(
            document.querySelector(`#${lineAnchor(gamma)}`)?.className,
        ).toContain('ring-2');
    });

    it('prefers the line over a heading that appears more than once', () => {
        const first = lineOf('## تکراری');
        const second = first + 4;

        render({ heading: 'تکراری', line: second });

        expect(
            document.querySelector(`#${lineAnchor(second)}`)?.className,
        ).toContain('ring-2');
        expect(
            document.querySelector(`#${lineAnchor(first)}`)?.className,
        ).not.toContain('ring-2');
    });

    it('copies a citation with the line of the current section', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        const second = lineOf('## تکراری') + 4;
        render({ heading: null, line: second + 2 });

        click(buttonNamed('Copy citation'));
        await act(async () => {
            await Promise.resolve();
        });

        expect(writeText).toHaveBeenCalledWith(
            `\`content/research/countries/finland.md:${String(second)}\`, section «تکراری»`,
        );
    });
});

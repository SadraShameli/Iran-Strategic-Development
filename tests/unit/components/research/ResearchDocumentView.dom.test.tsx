import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';

import type { ResearchDocument } from '~/lib/book/research/researchDocument';
import type * as InlineModule from '~/lib/book/research/researchInline';

import {
    type ReaderTarget,
    ResearchDocumentView,
} from '~/components/research/ResearchDocumentView';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { inlineLines } from '~/lib/book/research/researchInline';
import {
    chunkOfLine,
    layoutResearchDocument,
} from '~/lib/book/research/researchLayout';
import { lineAnchor } from '~/lib/book/research/researchLocation';

vi.mock('~/lib/book/research/researchInline', async (importOriginal) => {
    const actual = await importOriginal<typeof InlineModule>();
    return { ...actual, inlineLines: vi.fn(actual.inlineLines) };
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

class EverythingInSight {
    disconnect = vi.fn();
    unobserve = vi.fn();

    constructor(private readonly onSeen: IntersectionObserverCallback) {}

    observe(target: HTMLElement): void {
        if (target.dataset.chunk === undefined) return;
        const entry = { isIntersecting: true, target };
        Reflect.apply(this.onSeen, undefined, [[entry], this]);
    }
}

function buttonNamed(name: string): HTMLButtonElement | null {
    return (
        [...document.querySelectorAll('button')].find(
            (button) => textOf(button) === name,
        ) ?? null
    );
}

function giveTheContentsRoom(): void {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
        function (this: HTMLElement) {
            return this.tagName === 'LI' ? 32 : 300;
        },
    );
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(280);
}

function lineOf(text: string): number {
    const index = BODY.split('\n').indexOf(text);
    if (index === -1) throw new Error(`no line ${text}`);
    return index + 9;
}

function sourcesSince(count: number): string[] {
    return vi
        .mocked(inlineLines)
        .mock.calls.slice(count)
        .map(([source]) => source);
}

const marked = () =>
    textOf(document.querySelector('nav [aria-current="location"]'));

describe('ResearchDocumentView', () => {
    let view: Mounted | undefined;
    const onNavigate = vi.fn();

    function render(target: ReaderTarget): void {
        const element = (
            <ResearchDocumentView
                back={{ href: '/research', label: 'All documents' }}
                document={RESEARCH}
                isTocBeside
                kindLabel="Country studies"
                neighbours={null}
                onNavigate={onNavigate}
                search={null}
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
        vi.restoreAllMocks();
        toasts.success.mockReset();
    });

    it('has a document long enough to need several chunks', () => {
        expect(layout.chunks.length).toBeGreaterThanOrEqual(MARKERS.length);
    });

    it('re-renders only the chunks that gain or lose the target when navigating', () => {
        vi.stubGlobal('IntersectionObserver', EverythingInSight);
        render({ heading: null, line: null });
        const gamma = lineOf(`گاما ${FILLER}`);
        const before = vi.mocked(inlineLines).mock.calls.length;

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
        expect(document.querySelector('[data-opened]')?.id).toBe(
            lineAnchor(gamma),
        );
    });

    it('prefers the line over a heading that appears more than once', () => {
        const first = lineOf('## تکراری');
        const second = first + 4;

        render({ heading: 'تکراری', line: second });

        expect(
            [...document.querySelectorAll('[data-opened]')].map(
                (element) => element.id,
            ),
        ).toEqual([lineAnchor(second)]);
    });

    it('cites the chosen line while it is in view', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        const second = lineOf('## تکراری') + 4;
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
            new DOMRect(0, 0, 100, 100),
        );
        render({ heading: null, line: second + 2 });

        click(document.querySelector('button[aria-label="Copy citation"]'));
        await act(async () => {
            await Promise.resolve();
        });

        expect(writeText).toHaveBeenCalledWith(
            `“فنلاند”, section “تکراری”, ${globalThis.location.origin}/en/research?doc=countries/finland&line=${String(second + 2)}`,
        );
    });

    it('marks the chosen heading until the reader scrolls', () => {
        giveTheContentsRoom();
        render({ heading: null, line: null });
        expect(marked()).toBe('الفا 0');

        click(buttonNamed('الفا 3'));
        expect(marked()).toBe('الفا 3');
        expect(onNavigate).toHaveBeenCalledWith(lineOf('## الفا 3'));

        act(() => {
            document
                .querySelector('[data-slot="research-scroll"]')
                ?.dispatchEvent(new WheelEvent('wheel'));
        });
        expect(marked()).toBe('الفا 0');
    });

    it('returns to the kept place instead of the line in the address', () => {
        const kept = lineOf('## بتا 7');
        history.replaceState(
            {
                places: {
                    reader: {
                        count: 1,
                        key: lineAnchor(kept),
                        offset: 12,
                    },
                },
            },
            '',
        );
        const box = vi
            .spyOn(Element.prototype, 'getBoundingClientRect')
            .mockImplementation(function (this: Element) {
                return new DOMRect(
                    0,
                    this.id === lineAnchor(kept) ? 400 : 0,
                    1,
                    1,
                );
            });
        render({ heading: null, line: lineOf('## الفا 3') });

        expect(
            document.querySelector('[data-slot="research-scroll"]')?.scrollTop,
        ).toBeGreaterThanOrEqual(388);
        box.mockRestore();
        history.replaceState(null, '');
    });

    it('stays at the heading that is chosen again after a link by name', () => {
        giveTheContentsRoom();
        render({ heading: 'الفا 0', line: null });
        const scroller = document.querySelector(
            '[data-slot="research-scroll"]',
        );
        click(buttonNamed('الفا 0'));
        const kept = {
            count: 1,
            key: lineAnchor(lineOf('## بتا 7')),
            offset: 0,
        };
        history.replaceState({ places: { reader: kept } }, '');
        const drawn = vi.spyOn(Element.prototype, 'getBoundingClientRect');
        drawn.mockImplementation(function (this: Element) {
            return new DOMRect(0, this.id === kept.key ? 400 : 0, 1, 1);
        });

        render({ heading: null, line: lineOf('## الفا 0') });

        expect(scroller?.scrollTop).toBeLessThan(100);
        history.replaceState(null, '');
    });
});

import { act, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { type ReaderScroll, useReaderScroll } from '~/hooks/useReaderScroll';
import { layoutResearchDocument } from '~/lib/book/research/researchLayout';
import { lineAnchor } from '~/lib/book/research/researchLocation';

const CHUNKS = 6;
const DRAWN = 500;
const WAITING = 200;

const layout = layoutResearchDocument(
    Array.from({ length: CHUNKS }, (_, index) => `## باغ ${index}`).join(
        '\n\n',
    ),
    1,
    1,
);
const parts = { heights: layout.chunks.map(() => WAITING), layout };
const lastLine = layout.chunks.at(-1)?.line ?? null;
const onMoved = vi.fn();
const reader: { scroll?: ReaderScroll } = {};

function heightOf(section: Element): number {
    return section.childElementCount === 0 ? WAITING : DRAWN;
}

function Probe() {
    const scroller = useRef<HTMLDivElement>(null);
    const scroll = useReaderScroll(scroller, parts, lastLine, onMoved);
    reader.scroll = scroll;
    return (
        <div id="box" ref={scroller}>
            {layout.chunks.map(({ index, line }) => (
                <section data-chunk={index} key={index}>
                    {scroll.materialized.has(index) ? (
                        <p id={lineAnchor(line)} />
                    ) : null}
                </section>
            ))}
        </div>
    );
}

describe('useReaderScroll', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        vi.stubGlobal('IntersectionObserver', vi.fn());
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
            function (this: Element) {
                const section = this.closest('[data-chunk]');
                if (section === null) return new DOMRect(0, 0, 10, 600);
                const sections = [...document.querySelectorAll('[data-chunk]')];
                const top = sections
                    .slice(0, sections.indexOf(section))
                    .reduce((sum, one) => sum + heightOf(one), 0);
                const scrolled = document.querySelector('#box')?.scrollTop ?? 0;
                return new DOMRect(0, top - scrolled, 10, heightOf(section));
            },
        );
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('stays at the line while a part above it is drawn', () => {
        expect(layout.chunks).toHaveLength(CHUNKS);
        view = mount(<Probe />);
        const box = document.querySelector('#box');
        if (!box) throw new Error('no box');
        const start = 2 * DRAWN + 2 * WAITING;
        box.scrollTop = start;
        box.dispatchEvent(new Event('scroll'));

        act(() => {
            reader.scroll?.materialize([3]);
        });
        box.dispatchEvent(new Event('scroll'));

        expect(box.scrollTop).toBe(start + DRAWN - WAITING);
    });
});

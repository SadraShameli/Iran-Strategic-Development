import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { pdfUrl } from '~/components/book/bookLocation';
import { type HighlightState, HighlightStatus } from '~/hooks/useHighlight';
import {
    type HighlightJump,
    type HighlightSearch,
    useHighlightJump,
} from '~/hooks/useHighlightJump';

const PDF = 'a'.repeat(40);
const FOUND: HighlightState = {
    result: {
        hits: [
            { page: 3, y: 400 },
            { page: 12, y: 90 },
            { page: 40, y: 50 },
        ],
        pdf: PDF,
    },
    status: HighlightStatus.Ready,
};
const LOADING: HighlightState = {
    result: null,
    status: HighlightStatus.Loading,
};
const SOIL: HighlightSearch = {
    highlight: FOUND,
    mode: null,
    page: 12,
    query: 'خاک',
    source: pdfUrl(PDF),
};

const viewer = {
    goTo: vi.fn(),
    mark: vi.fn(),
    onAskAgain: () => vi.fn(),
    show: vi.fn(),
};
const latest: { jump?: HighlightJump } = {};

function Probe(search: HighlightSearch) {
    latest.jump = useHighlightJump(viewer, search);
    return null;
}

describe('useHighlightJump', () => {
    let view: Mounted;

    beforeEach(() => {
        view = mount(<Probe {...SOIL} />);
    });

    afterEach(() => {
        view.unmount();
        delete latest.jump;
        for (const spy of [viewer.goTo, viewer.mark, viewer.show]) {
            spy.mockReset();
        }
    });

    it('opens the match at the page that was asked for and steps from there', () => {
        expect(latest.jump?.hitIndex).toBe(1);
        expect(viewer.show).toHaveBeenCalledExactlyOnceWith({
            page: 12,
            top: 18,
        });

        act(() => {
            latest.jump?.step(1);
        });

        expect(latest.jump?.hitIndex).toBe(2);
        expect(viewer.goTo).toHaveBeenCalledOnce();
    });

    it('forgets the match of the last words and opens one of the new', () => {
        view.rerender(
            <Probe {...SOIL} highlight={LOADING} page={1} query="آب" />,
        );
        expect(latest.jump?.hitIndex).toBeNull();

        view.rerender(<Probe {...SOIL} page={1} query="آب" />);

        expect(latest.jump?.hitIndex).toBe(0);
        expect(viewer.show).toHaveBeenLastCalledWith({ page: 3, top: 328 });
    });

    it('stays at the match while the reader turns the pages', () => {
        view.rerender(<Probe {...SOIL} page={40} />);

        expect(latest.jump?.hitIndex).toBe(1);
        expect(viewer.show).toHaveBeenCalledOnce();
    });
});

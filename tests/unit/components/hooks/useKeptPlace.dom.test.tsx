import { act, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goTo } from '~tests/stubs/addressBar';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { useKeptPlace } from '~/hooks/useKeptPlace';
import { useTableView } from '~/hooks/useTableView';
import { rememberedPlace, rememberPlace } from '~/lib/history/historyEntry';
import { KeptPlace } from '~/lib/scroll/keptPlace';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const KEYS = ['a', 'b', 'c'];
const ROW = 100;

function box(): Element | null {
    return document.querySelector('#box');
}

function List({ content }: Readonly<{ content: null | string }>) {
    const scroller = useRef<HTMLDivElement>(null);
    useKeptPlace({
        attribute: 'data-row',
        content,
        name: KeptPlace.Documents,
        scroller,
    });
    return (
        <div id="box" ref={scroller}>
            {content === null
                ? null
                : KEYS.map((key) => <p data-row={key} key={key} />)}
        </div>
    );
}

function scrollTo(top: number): void {
    const element = box();
    if (!element) throw new Error('no box');
    element.scrollTop = top;
    element.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(200);
}

describe('useKeptPlace', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
            function (this: Element) {
                const key =
                    this instanceof HTMLElement ? this.dataset.row : undefined;
                const row = KEYS.indexOf(key ?? '');
                return row === -1
                    ? new DOMRect(0, 0, 10, 300)
                    : new DOMRect(
                          0,
                          row * ROW - (box()?.scrollTop ?? 0),
                          10,
                          ROW,
                      );
            },
        );
    });

    afterEach(() => {
        view?.unmount();
        vi.useRealTimers();
        vi.restoreAllMocks();
        history.replaceState(null, '');
    });

    it('returns to the kept row once the rows are there', () => {
        view = mount(<List content="x" />);
        scrollTo(130);
        view.unmount();

        view = mount(<List content={null} />);
        expect(box()?.scrollTop).toBe(0);
        view.rerender(<List content="x" />);

        expect(box()?.scrollTop).toBe(130);
    });

    it('starts the list anew after a sort, without losing the text beside it', () => {
        const table: { change?: ReturnType<typeof useTableView>['change'] } =
            {};
        function Table() {
            table.change = useTableView(KeptPlace.Documents, 25).change;
            return null;
        }
        goTo('');
        view = mount(<Table />);
        const place = { count: 1, key: 'line-9', offset: 2 };
        rememberPlace(KeptPlace.Documents, place);
        rememberPlace(KeptPlace.Reader, place);

        act(() => {
            table.change?.({ page: 2 });
        });

        expect(location.search).toBe('?documents-page=2');
        expect(rememberedPlace(KeptPlace.Documents)).toBeNull();
        expect(rememberedPlace(KeptPlace.Reader)).toEqual(place);
        view.unmount();
        view = undefined;
        goTo('');
    });

    it('remembers the place while the list was hidden, but not for other rows', () => {
        view = mount(<List content="x" />);
        scrollTo(130);
        view.rerender(<List content={null} />);
        history.replaceState(null, '');
        scrollTo(0);

        view.rerender(<List content="x" />);
        expect(box()?.scrollTop).toBe(130);

        view.rerender(<List content={null} />);
        history.replaceState(null, '');
        scrollTo(0);
        view.rerender(<List content="other" />);
        expect(box()?.scrollTop).toBe(0);
    });
});

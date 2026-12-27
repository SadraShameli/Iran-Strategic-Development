import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { useAhead } from '~/hooks/useAhead';
import { LazyPart } from '~/lib/request/LazyPart';

describe('fetching a part before the press', () => {
    let view: Mounted | undefined;
    const idle: IdleRequestCallback[] = [];

    beforeEach(() => {
        idle.length = 0;
        vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.restoreAllMocks();
    });

    function open() {
        const fetchPart = vi.fn(() => Promise.resolve('reader'));
        const part = new LazyPart(fetchPart);
        function Page() {
            useAhead(part);
            return (
                <>
                    <p>text</p>
                    <button type="button">
                        <span>open</span>
                    </button>
                </>
            );
        }
        view = mount(<Page />);
        return { fetchPart, page: view.container };
    }

    function comeNear(element: Element | null, type = 'pointerover'): void {
        act(() => {
            element?.dispatchEvent(new Event(type, { bubbles: true }));
        });
    }

    function stubIdle(): void {
        vi.stubGlobal('requestIdleCallback', (run: IdleRequestCallback) =>
            idle.push(run),
        );
    }

    it.each(['pointerover', 'focusin'])(
        'begins at the first %s on something to press, once',
        (type) => {
            stubIdle();
            const { fetchPart, page } = open();
            comeNear(page.querySelector('p'), type);
            expect(fetchPart).not.toHaveBeenCalled();

            comeNear(page.querySelector('span'), type);
            comeNear(page.querySelector('span'), type);

            expect(fetchPart).toHaveBeenCalledTimes(1);
        },
    );

    it('begins on a touch screen once the page is quiet, without any press', () => {
        stubIdle();
        const { fetchPart } = open();

        act(() => {
            for (const run of idle) {
                run({ didTimeout: false, timeRemaining: () => 10 });
            }
        });

        expect(fetchPart).toHaveBeenCalledTimes(1);
    });

    it('fetches nothing for a page that was left', () => {
        stubIdle();
        const { fetchPart } = open();
        view?.unmount();
        view = undefined;

        for (const run of idle) {
            run({ didTimeout: false, timeRemaining: () => 10 });
        }

        expect(fetchPart).not.toHaveBeenCalled();
    });
});

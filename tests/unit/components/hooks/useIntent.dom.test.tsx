import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { focus, mount, type Mounted, press } from '~tests/unit/components/dom';

import { useIntent } from '~/hooks/useIntent';

const begin = vi.fn<(goal: string) => void>();

function goalAt(element: Element): null | string {
    return element.closest<HTMLElement>('[data-goal]')?.dataset.goal ?? null;
}

function List() {
    return (
        <div {...useIntent(goalAt, begin)}>
            <input />
            <button data-goal="soil">
                <span>soil</span>
            </button>
            <button aria-selected data-goal="water" role="option">
                water
            </button>
        </div>
    );
}

describe('what a person is about to open', () => {
    let view: Mounted;

    beforeEach(() => {
        vi.useFakeTimers();
        begin.mockReset();
        view = mount(<List />);
    });

    afterEach(() => {
        view.unmount();
        vi.useRealTimers();
    });

    const find = (selector: string) =>
        view.container.querySelector<HTMLElement>(selector);
    const point = (selector: string, type = 'pointerover') => {
        act(() => {
            find(selector)?.dispatchEvent(
                new PointerEvent(type, { bubbles: true }),
            );
        });
    };

    it('is known once the pointer has rested on it', () => {
        point('[data-goal="soil"]');
        vi.advanceTimersByTime(60);
        point('span');
        expect(begin).not.toHaveBeenCalled();

        vi.advanceTimersByTime(20);

        expect(begin.mock.calls).toEqual([['soil']]);
    });

    it('is not what the pointer only passes over', () => {
        point('[data-goal="soil"]');
        vi.advanceTimersByTime(79);
        point('[data-goal="water"]');
        vi.advanceTimersByTime(79);
        point('input');
        vi.advanceTimersByTime(200);

        expect(begin).not.toHaveBeenCalled();
    });

    it('is known at once from a finger, from Tab and from the arrow keys', () => {
        point('[data-goal="soil"]', 'pointerdown');
        focus(find('[data-goal="soil"]'));
        act(() => {
            find('input')?.dispatchEvent(
                new KeyboardEvent('keyup', { bubbles: true, key: 'ArrowDown' }),
            );
        });
        press(find('input'), 'x');

        expect(begin.mock.calls).toEqual([['soil'], ['soil'], ['water']]);
    });

    it.each([{ saveData: true }, { effectiveType: '3g' }])(
        'is left alone on a line to be spared: %j',
        (connection) => {
            Object.defineProperty(navigator, 'connection', {
                configurable: true,
                value: connection,
            });
            point('[data-goal="soil"]', 'pointerdown');
            Reflect.deleteProperty(navigator, 'connection');

            expect(begin).not.toHaveBeenCalled();
        },
    );
});

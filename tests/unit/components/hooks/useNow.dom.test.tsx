import { act, Activity } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { useNow } from '~/hooks/useNow';
import { useFormat } from '~/lib/i18n/useFormat';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const EVENING = new Date(2026, 11, 31, 22, 0, 0);
const NOTHING: readonly string[] = [];

const drawn = vi.fn();

function ago(ms: number): string {
    return new Date(EVENING.getTime() - ms).toISOString();
}

function Dated({ iso }: Readonly<{ iso: string }>) {
    const now = useNow(NOTHING);
    return <p>{useFormat().dateTime(iso, now)}</p>;
}

function pass(ms: number): void {
    act(() => {
        vi.advanceTimersByTime(ms);
    });
}

function Since({ times }: Readonly<{ times: readonly string[] }>) {
    const now = useNow(times);
    const format = useFormat();
    drawn();
    return (
        <p>{times.map((iso) => format.relativeTime(iso, now)).join(', ')}</p>
    );
}

describe('a time on a page that stays open', () => {
    let view: Mounted | undefined;
    let visibility: DocumentVisibilityState;

    beforeEach(() => {
        vi.useFakeTimers({ now: EVENING });
        visibility = 'visible';
        vi.spyOn(document, 'visibilityState', 'get').mockImplementation(
            () => visibility,
        );
        drawn.mockReset();
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    function shown(): string {
        return textOf(view?.container);
    }

    function turn(next: DocumentVisibilityState): void {
        visibility = next;
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
    }

    it('changes at the moment its text does', () => {
        view = mount(<Since times={[ago(5 * MINUTE + 40 * SECOND)]} />);
        expect(shown()).toBe('5 min ago');

        pass(20 * SECOND - 1);
        expect(shown()).toBe('5 min ago');
        pass(1);

        expect(shown()).toBe('6 min ago');
    });

    it('follows each of several times', () => {
        view = mount(
            <Since times={[ago(2 * HOUR - SECOND), ago(3 * MINUTE)]} />,
        );
        expect(shown()).toBe('1 hour ago, 3 min ago');

        pass(SECOND);

        expect(shown()).toBe('2 hours ago, 3 min ago');
    });

    it('is not drawn again while its text stays the same', () => {
        view = mount(<Since times={[ago(HOUR)]} />);
        const before = drawn.mock.calls.length;

        pass(HOUR - 1);

        expect(drawn).toHaveBeenCalledTimes(before);
        expect(vi.getTimerCount()).toBe(1);
    });

    it('starts from the present for a new time', () => {
        view = mount(<Since times={[ago(3 * HOUR)]} />);
        pass(30 * MINUTE);

        view.rerender(<Since times={[ago(0)]} />);

        expect(shown()).toBe('30 min ago');
    });

    it('waits while nobody looks and is right on the return', () => {
        view = mount(<Since times={[ago(5 * MINUTE)]} />);

        turn('hidden');
        expect(vi.getTimerCount()).toBe(0);
        pass(HOUR);
        expect(shown()).toBe('5 min ago');
        turn('visible');

        expect(shown()).toBe('1 hour ago');
        expect(vi.getTimerCount()).toBe(1);
    });

    it('is right on the return to the window after the computer slept', () => {
        view = mount(<Since times={[ago(5 * MINUTE)]} />);
        vi.setSystemTime(EVENING.getTime() + 9 * HOUR);

        act(() => {
            globalThis.dispatchEvent(new Event('focus'));
        });

        expect(shown()).toBe('9 hours ago');
    });

    it('is right on a page that was kept and is shown again', () => {
        const page = (mode: 'hidden' | 'visible') => (
            <Activity mode={mode}>
                <Since times={[ago(5 * MINUTE)]} />
            </Activity>
        );
        view = mount(page('visible'));
        view.rerender(page('hidden'));
        expect(vi.getTimerCount()).toBe(0);
        pass(HOUR);

        view.rerender(page('visible'));

        expect(shown()).toBe('1 hour ago');
    });

    it('shows the year of a date once the year is over', () => {
        view = mount(<Dated iso={ago(48 * HOUR)} />);
        expect(shown()).not.toContain('2026');

        pass(2 * HOUR);

        expect(shown()).toContain('2026');
    });

    it('leaves no timer behind', () => {
        view = mount(<Since times={[ago(MINUTE)]} />);

        view.unmount();
        view = undefined;

        expect(vi.getTimerCount()).toBe(0);
    });
});

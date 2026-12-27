import { AsyncLocalStorage } from 'node:async_hooks';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { tellOnce } from '~/lib/observability/repeats';

const TEN_MINUTES = 10 * 60 * 1000;

const visitor = new AsyncLocalStorage<string>();
const tell = vi.fn<(times: number, who?: string) => void>();

const databaseAway = () =>
    Object.assign(new Error('refused'), { code: 'ECONNREFUSED' });

function breaks(place: string, error: unknown = databaseAway()): void {
    tellOnce(error, place, (times) => {
        tell(times, visitor.getStore());
    });
}

beforeEach(() => {
    vi.useFakeTimers();
    tell.mockReset();
});

afterEach(() => {
    vi.runAllTimers();
    vi.useRealTimers();
});

it('tells a fault that repeats once, and later how often it came back', () => {
    for (const who of ['mina', 'omid', 'noor']) {
        visitor.run(who, breaks, 'repeats');
    }
    expect(tell.mock.calls).toEqual([[1, 'mina']]);

    vi.advanceTimersByTime(TEN_MINUTES);
    expect(tell.mock.calls).toEqual([
        [1, 'mina'],
        [2, 'noor'],
    ]);

    vi.advanceTimersByTime(TEN_MINUTES);
    breaks('repeats');
    expect(tell).toHaveBeenLastCalledWith(1, undefined);
    expect(tell).toHaveBeenCalledTimes(3);
});

it.each([
    ['another place', 'elsewhere', databaseAway],
    [
        'another code',
        'kinds',
        () => Object.assign(new Error('refused'), { code: 'ENOSPC' }),
    ],
    ['another kind', 'kinds', () => new TypeError('refused')],
    ['no error', 'kinds', () => 'refused'],
    [
        'an error without texts',
        'kinds',
        () => Object.assign(new TypeError('x'), { message: null, stack: null }),
    ],
])('keeps %s apart', (_, place, fault) => {
    breaks('kinds');
    breaks(place, fault());

    expect(tell).toHaveBeenCalledTimes(2);
});

it('keeps no more than a hundred kinds in memory', () => {
    for (let kind = 0; kind < 150; kind += 1) breaks(`kind ${String(kind)}`);

    expect(tell).toHaveBeenCalledTimes(100);
});

it('takes the same fault with other words for the same one', () => {
    for (const name of ['mina', 'omid']) {
        breaks('words', new Error(`no reader\n    at ${name} (a.js:1:1)`));
    }

    expect(tell).toHaveBeenCalledOnce();
});

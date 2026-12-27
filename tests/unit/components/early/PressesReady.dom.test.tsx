import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount } from '~tests/unit/components/dom';

import { EarlyPressesAnswer } from '~/components/early/EarlyPresses';
import { MISSING_PART_ID, PRESSES_READY } from '~/components/early/missingPart';
import { LOCALES } from '~/lib/i18n/Locale';

const onReady = vi.fn();

beforeEach(() => {
    vi.useFakeTimers();
    document.addEventListener(PRESSES_READY, onReady);
});

afterEach(() => {
    document.removeEventListener(PRESSES_READY, onReady);
    onReady.mockReset();
    vi.useRealTimers();
});

it('tells once that every part of the page has started', () => {
    const view = mount(<EarlyPressesAnswer />);
    expect(onReady).not.toHaveBeenCalled();

    act(() => {
        vi.runAllTimers();
    });

    expect(onReady).toHaveBeenCalledTimes(1);
    view.unmount();
});

it('stays silent when the page is left before that', () => {
    mount(<EarlyPressesAnswer />).unmount();
    vi.runAllTimers();

    expect(onReady).not.toHaveBeenCalled();
});

it.each(LOCALES)('has its message hidden in the page in %s', (locale) => {
    const view = mount(<EarlyPressesAnswer />, locale);
    const message = view.container.querySelector(`#${MISSING_PART_ID}`);

    expect(message?.hasAttribute('hidden')).toBe(true);
    expect(message?.textContent.length).toBeGreaterThan(0);
    expect(message?.querySelectorAll('button')).toHaveLength(2);
    view.unmount();
});

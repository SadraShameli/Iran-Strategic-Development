import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { CountrySteps } from '~/components/front/CountrySteps';
import { Locale } from '~/lib/i18n/Locale';

const LAST = 9;
const JOURNEY = 1000;

describe('CountrySteps', () => {
    const scrollTo = vi.fn<(place: ScrollToOptions) => void>();
    let view: Mounted;

    function button(name: string): Element {
        const found = view.container.querySelector(
            `button[aria-label="${CSS.escape(name)}"]`,
        );
        if (!found) throw new Error(`no button ${name}`);
        return found;
    }

    function show(place: number, locale = Locale.English): void {
        view = mount(
            <div data-story="lands">
                <CountrySteps place={place} />
            </div>,
            locale,
        );
        vi.stubGlobal('scrollTo', scrollTo);
        const stage = view.container.querySelector('[data-story="lands"]');
        if (!stage) throw new Error('no stage');
        vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue(
            new DOMRect(0, 0, 100, innerHeight + JOURNEY * 1.04),
        );
    }

    function tap(name: string, at: number): void {
        const event = new MouseEvent('click', { bubbles: true });
        Object.defineProperty(event, 'timeStamp', { value: at });
        act(() => {
            button(name).dispatchEvent(event);
        });
    }

    function visited(): number[] {
        return scrollTo.mock.calls.map(([{ top = 0 }]) =>
            Math.round(((top - JOURNEY * 0.02) / JOURNEY) * LAST),
        );
    }

    beforeEach(() => {
        scrollTo.mockClear();
    });

    afterEach(() => {
        view.unmount();
        vi.restoreAllMocks();
    });

    it('goes one country further with each quick tap', () => {
        show(3);
        for (const at of [5000, 5200, 5400]) tap('Next country', at);
        tap('Previous country', 5600);

        expect(visited()).toEqual([4, 5, 6, 5]);
    });

    it('counts from the country on the screen after a rest', () => {
        show(3);
        tap('Next country', 5000);
        tap('Next country', 9000);

        expect(visited()).toEqual([4, 4]);
    });

    it.each([
        [0, 'Previous country', 'Next country'],
        [LAST, 'Next country', 'Previous country'],
    ])('stops at the end: %i', (place, closed, open) => {
        show(place);
        tap(closed, 5000);

        expect(scrollTo).not.toHaveBeenCalled();
        expect(button(closed).getAttribute('aria-disabled')).toBe('true');
        expect(button(open).getAttribute('aria-disabled')).toBe('false');
    });

    it('still opens a country by its own bar', () => {
        show(0);
        tap('Japan', 5000);

        expect(visited()).toEqual([3]);
    });

    it.each([
        [Locale.Persian, 'کشور قبلی', 'کشور بعدی'],
        [Locale.Dutch, 'Vorig land', 'Volgend land'],
    ])('names both buttons in %s', (locale, previous, next) => {
        show(4, locale);

        expect(button(previous)).not.toBeNull();
        expect(button(next)).not.toBeNull();
    });
});

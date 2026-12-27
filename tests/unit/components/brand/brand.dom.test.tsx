import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { LogoOnSight } from '~/components/brand/LogoOnSight';
import { Wordmark } from '~/components/brand/Wordmark';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

class FakeObserver {
    static last: FakeObserver | undefined;
    readonly #report: (entries: { isIntersecting: boolean }[]) => void;
    readonly disconnect = vi.fn();
    readonly observe = vi.fn();

    constructor(report: (entries: { isIntersecting: boolean }[]) => void) {
        this.#report = report;
        FakeObserver.last = this;
    }

    see(isIntersecting: boolean): void {
        act(() => {
            this.#report([{ isIntersecting }]);
        });
    }
}

describe('the brand', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.unstubAllGlobals();
    });

    it.each([Locale.English, Locale.Persian])(
        'writes the name in %s beside a silent logo',
        (locale) => {
            const site = textIn(locale, 'common.site');
            view = mount(<Wordmark />, locale);

            expect(textOf(view.container)).toBe(
                `${site('name')}${site('reform')}`,
            );
            expect(
                view.container
                    .querySelector('svg')
                    ?.getAttribute('aria-hidden'),
            ).toBe('true');
        },
    );

    it('draws the logo once, when most of it comes into view', () => {
        vi.stubGlobal('IntersectionObserver', FakeObserver);
        view = mount(<LogoOnSight />);
        const drawing = view.container.querySelector('svg');
        const observer = FakeObserver.last;

        expect(observer?.observe).toHaveBeenCalledWith(drawing);
        expect(drawing?.dataset.waits).toBe('');
        observer?.see(false);
        expect(drawing?.dataset.seen).toBeUndefined();
        observer?.see(true);
        expect(drawing?.dataset.seen).toBe('');
        expect(observer?.disconnect).toHaveBeenCalledTimes(1);
    });

    it('stops watching when it leaves the page', () => {
        vi.stubGlobal('IntersectionObserver', FakeObserver);
        view = mount(<LogoOnSight />);

        view.unmount();
        view = undefined;

        expect(FakeObserver.last?.disconnect).toHaveBeenCalledTimes(1);
    });
});

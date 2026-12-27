import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { ScrollHint } from '~/components/ui/scroll-hint';

const VISIBLE = 100;
const WHOLE = 300;

function hints(): (string | undefined)[] {
    return ['above', 'below'].map(
        (edge) =>
            document.body.querySelector<HTMLElement>(
                `[data-slot="scroll-hint-${CSS.escape(edge)}"]`,
            )?.dataset.shown,
    );
}

function scrollTo(menu: HTMLElement, top: number): void {
    act(() => {
        menu.scrollTop = top;
        menu.dispatchEvent(new Event('scroll'));
    });
}

describe('ScrollHint', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('shows on which side more choices follow', () => {
        view = mount(
            <div data-testid="menu">
                <ScrollHint>
                    <p>Choices</p>
                </ScrollHint>
            </div>,
        );
        const menu = view.container.querySelector<HTMLElement>(
            '[data-testid="menu"]',
        );
        if (!menu) throw new Error('no menu');
        expect(hints()).toEqual(['false', 'false']);
        Object.defineProperties(menu, {
            clientHeight: { value: VISIBLE },
            scrollHeight: { value: WHOLE },
        });

        scrollTo(menu, 0);
        expect(hints()).toEqual(['false', 'true']);
        scrollTo(menu, VISIBLE);
        expect(hints()).toEqual(['true', 'true']);
        scrollTo(menu, WHOLE - VISIBLE);
        expect(hints()).toEqual(['true', 'false']);
    });
});

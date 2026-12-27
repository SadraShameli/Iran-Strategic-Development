import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    focus,
    leave,
    mount,
    type Mounted,
    point,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { Button } from '~/components/ui/button';
import { IconTooltip, ReasonTooltip } from '~/components/ui/tooltip';

function reasoned(reason: null | string) {
    return (
        <ReasonTooltip reason={reason}>
            <Button>Add</Button>
        </ReasonTooltip>
    );
}

describe('IconTooltip', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        vi.restoreAllMocks();
        document.body.replaceChildren();
    });

    it('names the button, explains it and shows its keys from left to right', () => {
        vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
        view = mount(
            <IconTooltip
                description="Keeps the text of this chapter"
                label="Save"
                shortcut="Control+S"
            >
                <Button aria-label="Save" />
            </IconTooltip>,
        );
        focus(view.container.querySelector('button'));

        const tooltip = document.body.querySelector(
            '[data-slot="tooltip-content"]',
        );
        expect(textOf(tooltip)).toContain('Save');
        expect(textOf(tooltip)).toContain('Keeps the text of this chapter');
        const keys = tooltip?.querySelector('[data-slot="kbd-group"]');
        expect(keys?.getAttribute('dir')).toBe('ltr');
        expect([...(keys?.children ?? [])].map((key) => textOf(key))).toEqual([
            '⌘',
            'S',
        ]);
    });

    it('explains a button that is switched off', async () => {
        view = mount(
            <IconTooltip label="Next page">
                <Button aria-label="Next page" disabled />
            </IconTooltip>,
        );
        const button = view.container.querySelector('button');

        point(button);
        await settle();

        expect(textOf(document.querySelector('[role="tooltip"]'))).toBe(
            'Next page',
        );
        expect(button?.classList).toContain('disabled:pointer-events-auto');
        expect(button?.classList).not.toContain('disabled:pointer-events-none');
    });

    it('lets the pointer through and leaves with it', async () => {
        view = mount(
            <IconTooltip label="Edit">
                <Button aria-label="Edit" />
            </IconTooltip>,
        );
        const button = view.container.querySelector('button');
        point(button);
        await settle();
        expect(
            document.querySelector<HTMLElement>('[data-slot="tooltip-content"]')
                ?.style.pointerEvents,
        ).toBe('none');

        leave(button);

        expect(document.querySelector('[role="tooltip"]')).toBeNull();
    });

    it('gives a reason only while there is one', async () => {
        const mounted = mount(reasoned(null));
        view = mounted;
        const button = mounted.container.querySelector('button');
        point(button);
        await settle();
        expect(document.querySelector('[role="tooltip"]')).toBeNull();

        mounted.rerender(reasoned('Wait for the PDF'));
        point(button);
        await settle();

        expect(textOf(document.querySelector('[role="tooltip"]'))).toBe(
            'Wait for the PDF',
        );
    });
});

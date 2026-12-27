import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    textOf,
} from '~tests/unit/components/dom';

import { ConflictDialog } from '~/components/editor/ConflictDialog';

function compareButton(): HTMLButtonElement | null {
    return (
        [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(
            (candidate) => textOf(candidate) === 'Compare',
        ) ?? null
    );
}

function render(view: Mounted | undefined, text: string): Mounted {
    const element = (
        <ConflictDialog
            conflict={{ current: { sha256: 'e'.repeat(64), text } }}
            failure={null}
            isBusy={false}
            mine="نسخه من"
            onBack={vi.fn()}
            onClosed={vi.fn()}
            onKeepMine={vi.fn()}
            onTakeTheirs={vi.fn()}
        />
    );
    if (view) {
        view.rerender(element);
        return view;
    }
    return mount(element);
}

describe('ConflictDialog', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    it('compares the two versions on request', () => {
        view = render(view, 'نسخه دیگر');

        click(compareButton());

        expect(
            document.body.querySelector('[data-slot="diff-table"]'),
        ).not.toBeNull();
    });

    it('goes back to the text without choosing', () => {
        const onBack = vi.fn();
        const onTakeTheirs = vi.fn();
        view = mount(
            <ConflictDialog
                conflict={{ current: null }}
                failure={null}
                isBusy={false}
                mine="نسخه من"
                onBack={onBack}
                onClosed={vi.fn()}
                onKeepMine={vi.fn()}
                onTakeTheirs={onTakeTheirs}
            />,
        );

        press(document.body.querySelector('[role="dialog"]'), 'Escape');
        click(
            [...document.body.querySelectorAll('button')].find(
                (candidate) => textOf(candidate) === 'Back to my text',
            ) ?? null,
        );

        expect(onBack).toHaveBeenCalledTimes(2);
        expect(onTakeTheirs).not.toHaveBeenCalled();
    });

    it('starts a new conflict without the comparison open', () => {
        view = render(view, 'نسخه دیگر');
        click(compareButton());

        view = render(view, 'نسخه سوم');

        expect(
            document.body.querySelector('[data-slot="diff-table"]'),
        ).toBeNull();
        expect(compareButton()).not.toBeNull();
    });
});

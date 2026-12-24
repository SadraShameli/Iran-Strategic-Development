import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConflictDialog } from '~/components/editor/ConflictDialog';

import { click, mount, type Mounted, textOf } from '../dom';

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

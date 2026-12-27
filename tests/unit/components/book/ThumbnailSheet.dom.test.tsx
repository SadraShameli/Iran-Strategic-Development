import { afterEach, describe, expect, it } from 'vitest';
import {
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import { ThumbnailSheet } from '~/components/book/ThumbnailSheet';

function Panel({
    current,
    isOpen,
}: Readonly<{ current: null | number; isOpen: boolean }>) {
    return (
        <ThumbnailSheet isOpen={isOpen} onOpenChange={() => undefined}>
            {[1, 2, 3].map((page) => (
                <button
                    aria-current={page === current ? 'page' : undefined}
                    key={page}
                    type="button"
                >
                    {page}
                </button>
            ))}
        </ThumbnailSheet>
    );
}

describe('ThumbnailSheet', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    async function open(current: null | number): Promise<HTMLElement> {
        const opener = document.createElement('button');
        document.body.append(opener);
        opener.focus();
        view = mount(<Panel current={current} isOpen={false} />);
        view.rerender(<Panel current={current} isOpen />);
        await settle();
        return opener;
    }

    it('starts at the current page, so that Safari does not scroll to the first', async () => {
        await open(2);

        expect(textOf(document.activeElement)).toBe('2');
    });

    it('takes the focus also when the current page is not in the list', async () => {
        await open(null);

        const panel = document.querySelector('[role="dialog"]');
        expect(panel).not.toBeNull();
        expect(panel?.contains(document.activeElement)).toBe(true);
    });

    it('returns to where the reader came from', async () => {
        const opener = await open(2);
        view?.rerender(<Panel current={2} isOpen={false} />);
        await settle();

        expect(document.activeElement).toBe(opener);
    });
});

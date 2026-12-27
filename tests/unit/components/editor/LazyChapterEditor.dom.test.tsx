import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    settle,
    textOf,
} from '~tests/unit/components/dom';

import {
    chapterEditor,
    LazyChapterEditor,
} from '~/components/editor/LazyChapterEditor';

vi.mock('~/components/editor/ChapterEditor', () => {
    throw new Error('offline');
});

describe('an editor that cannot be fetched', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('offers to try again', async () => {
        const reload = vi.fn();
        await expect(chapterEditor.load()).resolves.toBeUndefined();
        view = mount(
            <LazyChapterEditor file="content/book/water.md" line={null} />,
        );
        await vi.waitFor(async () => {
            await settle();
            expect(textOf(view?.container)).toContain('Try again');
        });
        vi.stubGlobal('location', { reload });

        click(view.container.querySelector('button'));
        await settle(10);

        expect(reload).toHaveBeenCalledTimes(1);
    });
});

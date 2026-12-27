import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { EditorView } from '~/components/editor/EditorView';

const address = vi.hoisted(() => ({ file: '' }));
const code = vi.hoisted(() => ({ opened: vi.fn() }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams({ ...address, line: '3' }),
}));
vi.mock('~/components/editor/ChapterEditor', () => ({
    ChapterEditor: (props: object) => {
        code.opened(props);
        return <p>the text</p>;
    },
}));

describe('the address of the editor', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('is a file that does not exist outside the book, with the way back to the list', () => {
        address.file = '../../etc/x';
        view = mount(<EditorView />);

        expect(textOf(view.container)).toContain('This text does not exist');
        expect(textOf(view.container)).not.toContain('etc');
        expect(textOf(view.container.querySelector(':scope a'))).toBe(
            'Choose another text',
        );
    });

    it('keeps the room of the editor until its code is there', async () => {
        address.file = 'content/book/water.md';
        view = mount(<EditorView />);
        expect(
            view.container.querySelector('[aria-busy="true"]'),
        ).not.toBeNull();

        await act(async () => {
            await vi.waitFor(() => {
                expect(textOf(view?.container)).toBe('the text');
            });
        });
        expect(code.opened).toHaveBeenLastCalledWith({
            file: 'content/book/water.md',
            line: 3,
        });
    });
});

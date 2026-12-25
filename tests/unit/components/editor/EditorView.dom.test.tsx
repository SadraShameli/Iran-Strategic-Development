import { afterEach, describe, expect, it, vi } from 'vitest';

import { EditorView } from '~/components/editor/EditorView';

import { mount, type Mounted, textOf } from '../dom';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams({ file: '../../etc/x' }),
}));

describe('an address outside the book', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('is a file that does not exist, with the way back to the list', () => {
        view = mount(<EditorView />);

        expect(textOf(view.container)).toContain('This text does not exist');
        expect(textOf(view.container)).not.toContain('etc');
        expect(textOf(view.container.querySelector(':scope a'))).toBe(
            'Choose another text',
        );
    });
});

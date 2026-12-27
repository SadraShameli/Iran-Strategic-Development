import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withMessages } from '~tests/stubs/withMessages';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { HydratedEditor } from '~/components/editor/HydratedEditor';

vi.mock('~/components/editor/ChapterEditor', () => ({
    ChapterEditor: () => <button type="button">History</button>,
}));

describe('the editor in the page that the server sends', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    const editor = <HydratedEditor file="content/book/water.md" line={null} />;

    it('is only its placeholder, with nothing to press before the code is there', () => {
        const sent = renderToString(withMessages(editor));

        expect(sent).toContain('aria-busy="true"');
        expect(sent).not.toContain('<button');
    });

    it('is the editor itself as soon as it runs in the browser', () => {
        view = mount(editor);

        expect(textOf(view.container.querySelector('button'))).toBe('History');
        expect(view.container.querySelector('[aria-busy="true"]')).toBeNull();
    });
});

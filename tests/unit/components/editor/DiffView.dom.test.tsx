import { afterEach, describe, expect, it } from 'vitest';

import { DiffView } from '~/components/editor/DiffView';

import { click, mount, type Mounted, textOf } from '../dom';

const BEFORE = 'یک\nدو\nسه\n';
const AFTER = 'یک\nدو تازه\nسه\n';

function rows(view: Mounted, selector: string): string[] {
    return [...view.container.querySelectorAll(`:scope ${selector}`)].map(
        (row) =>
            `${textOf(row.querySelector(':scope [data-slot="diff-number"]'))} ${textOf(row.querySelector(':scope [data-slot="diff-text"]'))}`,
    );
}

describe('DiffView', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    function render() {
        view = mount(
            <DiffView
                after={AFTER}
                afterLabel="Current"
                before={BEFORE}
                beforeLabel="9 Oct"
            />,
        );
        return view;
    }

    it('shows both versions side by side, right to left, with changed words marked', () => {
        const mounted = render();

        expect(
            rows(mounted, '[data-side="before"][data-kind="removed"]'),
        ).toEqual(['2 دو']);
        expect(rows(mounted, '[data-side="after"][data-kind="added"]')).toEqual(
            ['2 دو تازه'],
        );
        expect(
            mounted.container
                .querySelector(':scope [data-side="after"] mark')
                ?.textContent.trim(),
        ).toBe('تازه');
        expect(
            mounted.container
                .querySelector(':scope [data-slot="diff-table"]')
                ?.getAttribute('dir'),
        ).toBe('rtl');
        expect(textOf(mounted.container)).toContain('9 Oct');
        expect(textOf(mounted.container)).toContain('Current');
    });

    it('switches to one column', () => {
        const mounted = render();

        click(mounted.container.querySelector(':scope [aria-label="Inline"]'));

        expect(
            rows(mounted, '[data-kind]').map((row) =>
                row.replace(/^\d+ /u, ''),
            ),
        ).toEqual(['یک', 'دو', 'دو تازه', 'سه']);
    });

    it('says when the versions are the same', () => {
        view = mount(
            <DiffView
                after={BEFORE}
                afterLabel="Current"
                before={BEFORE}
                beforeLabel="9 Oct"
            />,
        );

        expect(textOf(view.container)).toContain('No differences');
    });
});

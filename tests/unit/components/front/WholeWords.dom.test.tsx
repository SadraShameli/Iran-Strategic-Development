import { afterEach, describe, expect, it } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { WholeWords } from '~/components/front/WholeWords';

const TEXT = 'Een tuin met aardbeienplantjes, en appels.';

describe('WholeWords', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('keeps each long word in a box of its own, and the text as it was', () => {
        view = mount(<WholeWords>{TEXT}</WholeWords>);
        const boxes = [...view.container.querySelectorAll('span')];

        expect(view.container.textContent).toBe(TEXT);
        expect(boxes.map((word) => word.textContent)).toEqual([
            'aardbeienplantjes,',
        ]);
        expect(boxes[0]?.className).toContain('max-w-full');
        expect(boxes[0]?.className).toContain('hyphens-auto');
    });

    it('adds nothing around short words', () => {
        view = mount(<WholeWords>Een tuin</WholeWords>);

        expect(view.container.getHTML()).toBe('Een tuin');
    });
});

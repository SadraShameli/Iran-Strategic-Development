import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Activity } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { PageSurface, Surface } from '~/components/surface/PageSurface';

const STYLES = 'src/styles';

function Pages({ open }: Readonly<{ open: Surface }>) {
    return Object.values(Surface).map((surface) => (
        <Activity
            key={surface}
            mode={surface === open ? 'visible' : 'hidden'}
        >
            <PageSurface surface={surface} />
        </Activity>
    ));
}

describe('the page the whole document is styled for', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('is the one that is shown, also when another stays in the background', () => {
        const { dataset } = document.documentElement;
        view = mount(<Pages open={Surface.Front} />);
        expect(dataset.surface).toBe('front');

        view.rerender(<Pages open={Surface.Workspace} />);
        expect(dataset.surface).toBe('workspace');

        view.rerender(<Pages open={Surface.Front} />);
        expect(dataset.surface).toBe('front');

        view.unmount();
        view = undefined;
        expect(dataset.surface).toBeUndefined();
    });

    it('is never guessed from what the document holds', () => {
        const guesses = readdirSync(STYLES).flatMap(
            (file) =>
                readFileSync(path.join(STYLES, file), 'utf8').match(
                    /:root:has\(\s*\[data-s(?:urface|lot='sidebar).*/gu,
                ) ?? [],
        );

        expect(guesses).toEqual([]);
    });
});

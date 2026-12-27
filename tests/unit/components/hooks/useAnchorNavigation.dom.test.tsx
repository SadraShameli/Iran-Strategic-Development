import { afterEach, describe, expect, it, vi } from 'vitest';
import { push } from '~tests/stubs/addressBar';
import { click, mount, type Mounted } from '~tests/unit/components/dom';

import { Button } from '~/components/ui/button';
import { useAnchorNavigation } from '~/hooks/useAnchorNavigation';

vi.mock('next/navigation', async () => ({
    ...(await import('~tests/stubs/addressBar')),
    usePathname: () => '/dashboard',
}));

const HREF = '/dashboard?chapters-is-part=2#chapters';

function Page() {
    const goToAnchor = useAnchorNavigation();
    return (
        <>
            <Button onClick={goToAnchor(HREF)}>Part 2</Button>
            <div id="chapters" />
        </>
    );
}

describe('useAnchorNavigation', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        push.mockReset();
        vi.restoreAllMocks();
    });

    it('scrolls to the anchor itself after every click, also on the same address', () => {
        const scrolled = vi
            .spyOn(Element.prototype, 'scrollIntoView')
            .mockImplementation(() => {
                expect(push).toHaveBeenCalled();
            });
        view = mount(<Page />);
        expect(scrolled).not.toHaveBeenCalled();

        click(view.container.querySelector('button'));
        click(view.container.querySelector('button'));

        expect(push.mock.calls).toEqual([
            [HREF, { scroll: false }],
            [HREF, { scroll: false }],
        ]);
        expect(scrolled.mock.contexts).toEqual([
            view.container.querySelector('#chapters'),
            view.container.querySelector('#chapters'),
        ]);
    });
});

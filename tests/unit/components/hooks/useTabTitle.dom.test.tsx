import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { useTabTitle } from '~/hooks/useTabTitle';

const SITE = 'Iran Strategic Development';

function Named({ page }: Readonly<{ page: string }>) {
    useTabTitle(page);
    return null;
}

describe('useTabTitle', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        document.title = 'Overview';
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('names the tab and gives the old name back when it leaves', () => {
        view = mount(<Named page="Garden" />);
        expect(document.title).toBe(`Garden · ${SITE}`);
        view.rerender(<Named page="Forest" />);
        expect(document.title).toBe(`Forest · ${SITE}`);

        view.unmount();
        view = undefined;

        expect(document.title).toBe('Overview');
    });

    it('leaves the name of the next page alone', () => {
        view = mount(<Named page="Garden" />);
        document.title = 'Next page';

        view.unmount();
        view = undefined;

        expect(document.title).toBe('Next page');
    });
});

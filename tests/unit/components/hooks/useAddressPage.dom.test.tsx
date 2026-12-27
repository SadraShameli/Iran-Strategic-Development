import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { INITIAL_VIEWER_STATE } from '~/components/book/viewer/PdfViewerController';
import { type AddressPageViewer, useAddressPage } from '~/hooks/useAddressPage';
import { historyState } from '~/lib/history/historyEntry';

const onFollow = vi.fn<(page: number) => void>();
const show = vi.fn<AddressPageViewer['show']>();
const viewer: AddressPageViewer = {
    getState: () => ({ ...INITIAL_VIEWER_STATE, page: 152 }),
    show,
};

function Probe({
    page,
    written = null,
}: Readonly<{ page: number; written?: null | number }>) {
    const noteWritten = useAddressPage(viewer, page, onFollow);
    useEffect(() => {
        if (written !== null) noteWritten(written);
    }, [noteWritten, written]);
    return null;
}

describe('useAddressPage', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        globalThis.history.replaceState(null, '', '/book');
        view = mount(<Probe page={152} />);
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        show.mockReset();
        onFollow.mockReset();
    });

    it('goes to the page a link asks for', () => {
        view?.rerender(<Probe page={30} />);

        expect(show).toHaveBeenCalledExactlyOnceWith({ page: 30 });
        expect(onFollow).toHaveBeenCalledExactlyOnceWith(30);
    });

    it('stays where a jump put the reader, although the page above fills the screen', () => {
        globalThis.history.replaceState(
            historyState({ page: 151, top: 432 }),
            '',
        );
        view?.rerender(<Probe page={151} />);

        expect(show).not.toHaveBeenCalled();
    });

    it('does not answer the address the book wrote itself', () => {
        view?.rerender(<Probe page={152} written={151} />);
        view?.rerender(<Probe page={151} written={151} />);

        expect(show).not.toHaveBeenCalled();
    });
});

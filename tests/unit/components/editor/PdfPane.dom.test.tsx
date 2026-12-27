import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type Mock,
    vi,
} from 'vitest';
import {
    click,
    focus,
    mount,
    type Mounted,
    textOf,
} from '~tests/unit/components/dom';
import { sampleSnapshot, VERSION_A } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { pdfUrl } from '~/components/book/bookLocation';
import { INITIAL_VIEWER_STATE } from '~/components/book/viewer/PdfViewerController';
import { type ViewerState, ViewerStatus } from '~/components/book/viewer/types';
import { PdfPane } from '~/components/editor/PdfPane';
import { SnapshotClient } from '~/components/snapshot/SnapshotClient';
import { FailureKind } from '~/lib/request/requestFailure';

const viewer = vi.hoisted(
    (): {
        controller: Record<'getState' | 'goTo' | 'load', Mock>;
        state: null | ViewerState;
    } => ({
        controller: { getState: vi.fn(), goTo: vi.fn(), load: vi.fn() },
        state: null,
    }),
);

vi.mock('next/navigation', () => ({
    usePathname: () => '/edit',
    useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('~/hooks/usePdfViewer', () => ({
    usePdfViewer: () => ({
        controller: viewer.controller,
        hostRef: vi.fn(),
        state: viewer.state,
    }),
}));

const NO_PDF = 'There is no PDF yet';

function shows(state: Partial<ViewerState>): void {
    viewer.state = { ...INITIAL_VIEWER_STATE, ...state };
}

function waitingClient(): SnapshotClient {
    return new SnapshotClient({
        buildingIntervalMs: 3_600_000,
        fetch: vi.fn(),
        idleIntervalMs: 3_600_000,
        url: '/api/book/snapshot',
        visibility: { isHidden: () => false, onChange: () => vi.fn() },
    });
}

describe('the book page beside the text', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        shows({});
        viewer.controller.getState.mockReturnValue(INITIAL_VIEWER_STATE);
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.clearAllMocks();
    });

    function render(client: SnapshotClient): Mounted {
        view = mount(
            <WithSnapshot client={client}>
                <PdfPane page={7} />
            </WithSnapshot>,
        );
        return view;
    }

    it('shows the shape of a page until it knows whether there is a PDF', () => {
        const { container } = render(waitingClient());

        expect(container.querySelector('[aria-busy]')).not.toBeNull();
        expect(textOf(container)).not.toContain(NO_PDF);
    });

    it('says that there is no PDF only when the book has none', async () => {
        const { container } = render(
            await seededSnapshotClient(sampleSnapshot({ version: null })),
        );

        expect(textOf(container)).toContain(NO_PDF);
        expect(container.querySelector('[aria-busy]')).toBeNull();
        expect(viewer.controller.load).not.toHaveBeenCalled();
    });

    it('offers with a word to try again when the PDF cannot be shown', async () => {
        shows({
            failure: { detail: 'HTTP 500', kind: FailureKind.Broken },
            status: ViewerStatus.Failed,
        });
        const { container } = render(
            await seededSnapshotClient(sampleSnapshot()),
        );
        expect(textOf(container)).toContain('The PDF could not be shown');
        expect(viewer.controller.load).toHaveBeenCalledOnce();

        click(
            [...container.querySelectorAll('button')].find(
                (button) => textOf(button) === 'Try again',
            ) ?? null,
        );

        expect(viewer.controller.load).toHaveBeenCalledTimes(2);
        expect(viewer.controller.load).toHaveBeenLastCalledWith(
            pdfUrl(VERSION_A),
            { page: 7 },
        );
    });

    it('names the page and what the link beside it does', async () => {
        shows({ page: 7, pageCount: 60, status: ViewerStatus.Ready });
        const { container } = render(
            await seededSnapshotClient(sampleSnapshot()),
        );
        const badge = container.querySelector('[data-slot="badge"]');
        expect(
            [...(badge?.children ?? [])].map((label) => textOf(label)),
        ).toEqual(['Page 7', 'Page 7 of 60']);

        focus(container.querySelector<HTMLElement>('a'));

        expect(
            textOf(
                document.body.querySelector('[data-slot="tooltip-content"]'),
            ),
        ).toContain('Open in the book viewer');
    });
});

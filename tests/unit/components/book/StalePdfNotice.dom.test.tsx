import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { StalePdfNotice } from '~/components/book/StalePdfNotice';
import { PdfViewerController } from '~/components/book/viewer/PdfViewerController';
import {
    type OpenedDocument,
    type PdfEngine,
    type PdfStage,
    ViewerStatus,
} from '~/components/book/viewer/types';
import { FailureKind } from '~/lib/request/requestFailure';

const DOCUMENT: OpenedDocument = { pageAspect: 1.5, pageCount: 3, scale: 1 };

function engine(broken: ReadonlySet<string>): PdfEngine {
    return {
        createStage: (): PdfStage => ({
            apply: vi.fn(),
            destroy: vi.fn(),
            goTo: vi.fn(),
            location: () => ({ page: 1 }),
            mark: vi.fn(),
            onPageChange: vi.fn(),
            onScaleChange: vi.fn(),
            open: (source) =>
                broken.has(source)
                    ? Promise.reject(new Error('lost'))
                    : Promise.resolve(DOCUMENT),
            renderThumbnail: () => ({
                cancel: vi.fn(),
                promise: Promise.resolve(),
            }),
            show: vi.fn(),
            step: vi.fn(),
            zoomBy: vi.fn(),
        }),
    };
}

describe('a PDF that could not be updated', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('keeps the earlier pages, says so and can be tried again', async () => {
        const broken = new Set(['new.pdf']);
        const controller = new PdfViewerController(
            document.createElement('div'),
            engine(broken),
        );
        await controller.load('old.pdf', { page: 1 });
        await controller.reloadKeepingPosition('new.pdf');
        const { failure, reloading, source, status } = controller.getState();
        expect({ failure, reloading, source, status }).toEqual({
            failure: { detail: 'lost', kind: FailureKind.Broken },
            reloading: false,
            source: 'old.pdf',
            status: ViewerStatus.Ready,
        });
        const onRetry = vi.fn();
        view = mount(
            <StalePdfNotice onRetry={onRetry} state={controller.getState()} />,
        );
        expect(textOf(view.container)).toContain('could not be updated');
        click(view.container.querySelector('button'));
        expect(onRetry).toHaveBeenCalledTimes(1);

        broken.clear();
        await controller.reloadKeepingPosition('new.pdf');

        view.rerender(
            <StalePdfNotice onRetry={onRetry} state={controller.getState()} />,
        );
        expect(textOf(view.container)).toBe('');
    });

    it('is forgotten when the pages on screen are the wanted ones again', async () => {
        const controller = new PdfViewerController(
            document.createElement('div'),
            engine(new Set(['new.pdf'])),
        );
        await controller.load('old.pdf', { page: 1 });
        await controller.reloadKeepingPosition('new.pdf');

        await controller.reloadKeepingPosition('old.pdf');

        expect(controller.getState().failure).toBeNull();
    });
});

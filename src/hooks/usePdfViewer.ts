'use client';

import {
    type RefCallback,
    useCallback,
    useState,
    useSyncExternalStore,
} from 'react';

import type {
    PdfEngine,
    ViewerState,
    ViewSettings,
} from '~/components/book/viewer/types';

import { PdfJsEngine } from '~/components/book/viewer/PdfJsEngine';
import {
    DEFAULT_VIEW_SETTINGS,
    INITIAL_VIEWER_STATE,
    PdfViewerController,
} from '~/components/book/viewer/PdfViewerController';
import { subscribeNever } from '~/hooks/subscribeNever';

export interface PdfViewerHandle {
    readonly controller: null | PdfViewerController;
    readonly hostRef: RefCallback<HTMLDivElement>;
    readonly state: ViewerState;
}

export interface PdfViewerOptions {
    readonly createEngine?: () => PdfEngine;
    readonly initialSettings?: () => ViewSettings;
}

const createPdfJsEngine = (): PdfEngine => new PdfJsEngine();
const initialState = (): ViewerState => INITIAL_VIEWER_STATE;
const defaultSettings = (): ViewSettings => DEFAULT_VIEW_SETTINGS;

export function usePdfViewer({
    createEngine = createPdfJsEngine,
    initialSettings = defaultSettings,
}: PdfViewerOptions = {}): PdfViewerHandle {
    const [controller, setController] = useState<null | PdfViewerController>(
        null,
    );

    const hostRef = useCallback<RefCallback<HTMLDivElement>>(
        (host) => {
            if (!host) return;
            const created = new PdfViewerController(
                host,
                createEngine(),
                initialSettings(),
            );
            setController(created);
            return () => {
                created.destroy();
                setController(null);
            };
        },
        [createEngine, initialSettings],
    );

    const state = useSyncExternalStore(
        controller?.subscribe ?? subscribeNever,
        controller?.getState ?? initialState,
        initialState,
    );

    return { controller, hostRef, state };
}

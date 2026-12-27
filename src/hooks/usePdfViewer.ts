'use client';

import { useTranslations } from 'next-intl';
import {
    type RefCallback,
    useCallback,
    useState,
    useSyncExternalStore,
} from 'react';

import { PdfJsEngine } from '~/components/book/viewer/PdfJsEngine';
import { pdfJsRuntime } from '~/components/book/viewer/pdfJsRuntime';
import {
    DEFAULT_VIEW_SETTINGS,
    INITIAL_VIEWER_STATE,
    PdfViewerController,
} from '~/components/book/viewer/PdfViewerController';
import type {
    PdfEngine,
    ViewerState,
    ViewSettings,
} from '~/components/book/viewer/types';
import { retryPart } from '~/hooks/retryPart';
import { subscribeNever } from '~/hooks/subscribeNever';
import { useFormat } from '~/lib/i18n/useFormat';

export interface PdfViewerHandle {
    readonly controller: null | PdfViewerController;
    readonly hostRef: RefCallback<HTMLDivElement>;
    readonly retry: () => void;
    readonly state: ViewerState;
}

export interface PdfViewerOptions {
    readonly createEngine?: () => PdfEngine;
    readonly initialSettings?: () => ViewSettings;
}

const initialState = (): ViewerState => INITIAL_VIEWER_STATE;
const defaultSettings = (): ViewSettings => DEFAULT_VIEW_SETTINGS;

export function usePdfViewer({
    createEngine,
    initialSettings = defaultSettings,
}: PdfViewerOptions = {}): PdfViewerHandle {
    const t = useTranslations('book');
    const format = useFormat();
    const [controller, setController] = useState<null | PdfViewerController>(
        null,
    );

    const hostRef = useCallback<RefCallback<HTMLDivElement>>(
        (host) => {
            if (!host) return;
            const created = new PdfViewerController(
                host,
                createEngine?.() ??
                    new PdfJsEngine(
                        (page) =>
                            t('thumbnails.page', { page: format.number(page) }),
                        t('viewer.pages'),
                    ),
                initialSettings(),
            );
            setController(created);
            return () => {
                created.destroy();
                setController(null);
            };
        },
        [createEngine, format, initialSettings, t],
    );

    const state = useSyncExternalStore(
        controller?.subscribe ?? subscribeNever,
        controller?.getState ?? initialState,
        initialState,
    );

    const retry = useCallback(() => {
        void controller?.retry();
        void retryPart(pdfJsRuntime);
    }, [controller]);

    return { controller, hostRef, retry, state };
}

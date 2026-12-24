'use client';

import {
    createContext,
    type ReactNode,
    use,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react';

import type { PdfViewerController } from '~/components/book/viewer/PdfViewerController';
import type { ViewerState } from '~/components/book/viewer/types';

import { subscribeNever } from '~/hooks/subscribeNever';

interface ViewerContextValue {
    readonly controller: null | PdfViewerController;
    readonly publish: (controller: null | PdfViewerController) => void;
}

const ViewerContext = createContext<ViewerContextValue>({
    controller: null,
    publish: ignorePublication,
});

export function usePublishViewerController(
    controller: null | PdfViewerController,
): void {
    const { publish } = use(ViewerContext);
    useEffect(() => {
        publish(controller);
        return () => {
            publish(null);
        };
    }, [controller, publish]);
}

export function useViewerController(): null | PdfViewerController {
    return use(ViewerContext).controller;
}

export function useViewerSelector<T>(
    select: (state: ViewerState) => T,
    fallback: T,
): T {
    const controller = useViewerController();
    return useSyncExternalStore(
        controller?.subscribe ?? subscribeNever,
        () => (controller ? select(controller.getState()) : fallback),
        () => fallback,
    );
}

export function ViewerProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [controller, publish] = useState<null | PdfViewerController>(null);
    const value = useMemo(() => ({ controller, publish }), [controller]);
    return <ViewerContext value={value}>{children}</ViewerContext>;
}

function ignorePublication(): void {
    return;
}

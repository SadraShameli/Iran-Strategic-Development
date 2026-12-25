'use client';

import {
    createContext,
    type ReactNode,
    use,
    useEffect,
    useMemo,
    useState,
} from 'react';

interface OpenDocumentValue {
    readonly publish: (title: null | string) => void;
    readonly title: null | string;
}

const OpenDocumentContext = createContext<OpenDocumentValue>({
    publish: ignoreTitle,
    title: null,
});

export function OpenDocumentProvider({
    children,
}: Readonly<{ children: ReactNode }>) {
    const [title, publish] = useState<null | string>(null);
    const value = useMemo(() => ({ publish, title }), [title]);
    return <OpenDocumentContext value={value}>{children}</OpenDocumentContext>;
}

export function useOpenDocument(): null | string {
    return use(OpenDocumentContext).title;
}

export function usePublishOpenDocument(title: null | string): void {
    const { publish } = use(OpenDocumentContext);
    useEffect(() => {
        publish(title);
        return () => {
            publish(null);
        };
    }, [publish, title]);
}

function ignoreTitle(): void {
    return;
}

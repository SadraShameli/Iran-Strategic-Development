'use client';

import {
    createContext,
    type ReactNode,
    use,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { BookApi } from '~/components/editor/BookApi';
import { EditorDrafts } from '~/components/editor/EditorDrafts';

interface EditingContextValue {
    readonly api: BookApi;
    readonly drafts: EditorDrafts;
    readonly isBusy: boolean;
    readonly isEnabled: boolean;
    readonly outdatedManifest: null | string;
    readonly runAlone: RunAlone;
    readonly setOutdatedManifest: (sha: string) => void;
}

type RunAlone = <T>(run: () => Promise<T>) => Promise<null | T>;

const sharedApi = new BookApi();

const EditingContext = createContext<EditingContextValue>({
    api: sharedApi,
    drafts: new EditorDrafts(null),
    isBusy: false,
    isEnabled: false,
    outdatedManifest: null,
    runAlone: (run) => run(),
    setOutdatedManifest: ignore,
});

export function EditingProvider({
    api = sharedApi,
    children,
    isEnabled,
}: Readonly<{ api?: BookApi; children: ReactNode; isEnabled: boolean }>) {
    const [drafts] = useState(() => EditorDrafts.browser());
    const [outdatedManifest, setOutdatedManifest] = useState<null | string>(
        null,
    );
    const running = useRef(false);
    const [isBusy, setIsBusy] = useState(false);
    const runAlone = useCallback<RunAlone>(async (run) => {
        if (running.current) return null;
        running.current = true;
        setIsBusy(true);
        try {
            return await run();
        } finally {
            running.current = false;
            setIsBusy(false);
        }
    }, []);

    useEffect(() => {
        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            if (drafts.hasUnstored) event.preventDefault();
        };
        globalThis.addEventListener('beforeunload', onBeforeUnload);
        return () => {
            globalThis.removeEventListener('beforeunload', onBeforeUnload);
        };
    }, [drafts]);

    const value = useMemo(
        () => ({
            api,
            drafts,
            isBusy,
            isEnabled,
            outdatedManifest,
            runAlone,
            setOutdatedManifest,
        }),
        [api, drafts, isBusy, isEnabled, outdatedManifest, runAlone],
    );
    return <EditingContext value={value}>{children}</EditingContext>;
}

export function useEditing(): EditingContextValue {
    return use(EditingContext);
}

function ignore(): void {
    return;
}

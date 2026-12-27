'use client';

import {
    createContext,
    type ReactNode,
    type RefObject,
    use,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { BookApi } from '~/components/editor/BookApi';
import { EditorDrafts } from '~/components/editor/EditorDrafts';
import { useUnsavedWork } from '~/hooks/unsavedWork';

export interface OpenText {
    readonly file: string;
    readonly refresh: () => Promise<void>;
}

interface EditingContextValue {
    readonly api: BookApi;
    readonly changedEntry: null | string;
    readonly drafts: EditorDrafts;
    readonly isBusy: boolean;
    readonly memberId: null | string;
    readonly openedTitle: null | string;
    readonly openText: Readonly<RefObject<null | OpenText>>;
    readonly publishOpenText: (text: null | OpenText) => void;
    readonly runAlone: RunAlone;
    readonly setChangedEntry: (identity: null | string) => void;
    readonly setOpenedTitle: (title: null | string) => void;
}

type RunAlone = <T>(run: () => Promise<T>) => Promise<null | T>;

const EditingContext = createContext<EditingContextValue>({
    api: new BookApi(),
    changedEntry: null,
    drafts: new EditorDrafts(null),
    isBusy: false,
    memberId: null,
    openedTitle: null,
    openText: { current: null },
    publishOpenText: ignore,
    runAlone: (run) => run(),
    setChangedEntry: ignore,
    setOpenedTitle: ignore,
});

export function EditingProvider({
    api: givenApi,
    children,
    memberId: openedBy = null,
}: Readonly<{
    api?: BookApi;
    children: ReactNode;
    memberId?: null | string;
}>) {
    const [memberId] = useState(openedBy);
    const [ownApi] = useState(() => new BookApi(undefined, memberId));
    const api = givenApi ?? ownApi;
    const [drafts] = useState(() => EditorDrafts.browser(memberId));
    const [openedTitle, setOpenedTitle] = useState<null | string>(null);
    const [changedEntry, setChangedEntry] = useState<null | string>(null);
    const openText = useRef<null | OpenText>(null);
    const publishOpenText = useCallback((text: null | OpenText) => {
        openText.current = text;
    }, []);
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

    useUnsavedWork(() => running.current || drafts.hasUnstored);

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
            changedEntry,
            drafts,
            isBusy,
            memberId,
            openedTitle,
            openText,
            publishOpenText,
            runAlone,
            setChangedEntry,
            setOpenedTitle,
        }),
        [
            api,
            changedEntry,
            drafts,
            isBusy,
            memberId,
            openedTitle,
            publishOpenText,
            runAlone,
        ],
    );
    return <EditingContext value={value}>{children}</EditingContext>;
}

export function useEditing(): EditingContextValue {
    return use(EditingContext);
}

function ignore(): void {
    return;
}

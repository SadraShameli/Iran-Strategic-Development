import type { Text } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { useTranslations } from 'next-intl';
import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react';

import {
    refreshText,
    replaceText,
    setEditable,
} from '~/components/editor/codemirror';
import { useEditing } from '~/components/editor/EditingProvider';
import {
    type Conflict,
    EditorSession,
    SaveAttempt,
    type SessionState,
    SessionStatus,
} from '~/components/editor/EditorSession';
import { toast } from '~/components/ui/toast';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useSnapshot, useSnapshotClient } from '~/hooks/useSnapshot';
import { isOtherMember } from '~/lib/access/isOtherMember';

export interface EditorSessionHandle {
    readonly changed: (doc: Text) => void;
    readonly conflict: Conflict | null;
    readonly discardDraft: () => void;
    readonly initialText: null | string;
    readonly isForOther: boolean;
    readonly keepMine: () => void;
    readonly leaveBehind: () => void;
    readonly leaveDraft: () => void;
    readonly openAgain: () => Promise<void>;
    readonly putConflictAside: () => void;
    readonly reloadAfterRestore: () => Promise<void>;
    readonly restoreDraft: () => void;
    readonly save: () => void;
    readonly state: SessionState;
    readonly takeTheirs: () => void;
    readonly text: null | string;
}

const CHECK_DELAY_MS = 900;
const SERVER_POLL_MS = 5000;

export function useEditorSession(
    file: string,
    view: EditorView | null,
): EditorSessionHandle {
    const { api, drafts, memberId, publishOpenText } = useEditing();
    const snapshots = useSnapshotClient();
    const { member } = useSnapshot();
    const isForOther = isOtherMember(memberId, member);
    const t = useTranslations('editor');
    const session = useMemo(
        () => new EditorSession(file, api, drafts),
        [api, drafts, file],
    );
    const state = useSyncExternalStore(
        session.subscribe,
        session.getState,
        session.getState,
    );
    const [initialText, setInitialText] = useState<null | string>(null);
    const [text, setText] = useState<null | string>(null);
    const [putAside, setPutAside] = useState<Conflict | null>(null);
    const checkedText = useDebouncedValue(text, CHECK_DELAY_MS);
    const isReady = state.status === SessionStatus.Ready;

    const show = useCallback((opened: null | string) => {
        if (opened === null) return;
        setInitialText(opened);
        setText(opened);
    }, []);

    useEffect(() => {
        let isCurrent = true;
        const open = async () => {
            const opened = await session.open();
            if (isCurrent) show(opened);
        };
        void open();
        return () => {
            isCurrent = false;
        };
    }, [session, show]);

    useEffect(() => {
        const onPageHide = () => {
            session.rememberDraft();
        };
        const onDraftsChange = () => {
            session.draftsChanged();
        };
        globalThis.addEventListener('pagehide', onPageHide);
        globalThis.addEventListener('pageshow', onDraftsChange);
        globalThis.addEventListener('storage', onDraftsChange);
        return () => {
            globalThis.removeEventListener('pageshow', onDraftsChange);
            globalThis.removeEventListener('storage', onDraftsChange);
            globalThis.removeEventListener('pagehide', onPageHide);
            session.rememberDraft();
        };
    }, [session]);

    useEffect(() => {
        if (view) setEditable(view, !state.isLocked && !isForOther);
    }, [isForOther, state.isLocked, view]);

    useEffect(() => {
        if (!isReady || checkedText === null) return;
        const abort = new AbortController();
        void session.check(checkedText, abort.signal);
        return () => {
            abort.abort();
        };
    }, [checkedText, isReady, session]);

    useEffect(() => {
        if (!view || !isReady) return;
        const poll = async () => {
            if (document.visibilityState !== 'visible') return;
            const next = await session.refresh();
            if (next === null) return;
            refreshText(view, next);
            setText(next);
        };
        publishOpenText({ file, refresh: poll });
        const timer = setInterval(() => {
            void poll();
        }, SERVER_POLL_MS);
        const onFocus = () => {
            void poll();
        };
        globalThis.addEventListener('focus', onFocus);
        return () => {
            publishOpenText(null);
            clearInterval(timer);
            globalThis.removeEventListener('focus', onFocus);
        };
    }, [file, isReady, publishOpenText, session, view]);

    const replaceWith = (next: null | string) => {
        if (next === null) return;
        if (!view) {
            show(next);
            return;
        }
        replaceText(view, next);
        setText(next);
    };

    const openAgain = async () => {
        show(await session.open());
    };

    const showUpdate = useCallback(
        async (attempt: Promise<SaveAttempt>) => {
            const outcome = await attempt;
            if (outcome === SaveAttempt.Saved) void snapshots.reload();
            return outcome;
        },
        [snapshots],
    );

    const save = useCallback(() => {
        if (!view) return;
        setPutAside(null);
        const attempt = async () => {
            const outcome = await showUpdate(
                session.save(view.state.doc.toString()),
            );
            if (outcome === SaveAttempt.Locked) {
                toast.info(t('draft.chooseFirst'));
            }
        };
        void attempt();
    }, [session, showUpdate, t, view]);

    const changed = useCallback(
        (doc: Text) => {
            const value = doc.toString();
            session.changed(value);
            setText(value);
        },
        [session],
    );

    return {
        changed,
        conflict: state.conflict === putAside ? null : state.conflict,
        discardDraft: () => {
            session.discardDraft();
        },
        initialText,
        isForOther,
        keepMine: () => {
            if (view) {
                void showUpdate(session.keepMine(view.state.doc.toString()));
            }
        },
        leaveBehind: () => {
            if (state.isKept) session.rememberDraft();
            else session.abandonDraft();
        },
        leaveDraft: () => {
            session.leaveDraft();
        },
        openAgain,
        putConflictAside: () => {
            setPutAside(state.conflict);
        },
        reloadAfterRestore: async () => {
            void snapshots.reload();
            setPutAside(session.getState().conflict);
            if (session.getState().status === SessionStatus.Missing) {
                await openAgain();
            } else {
                replaceWith(await session.reload());
            }
        },
        restoreDraft: () => {
            replaceWith(session.restoreDraft());
        },
        save,
        state,
        takeTheirs: () => {
            const theirs = session.takeTheirs();
            if (session.getState().status === SessionStatus.Missing) {
                setInitialText(null);
            }
            replaceWith(theirs);
        },
        text,
    };
}

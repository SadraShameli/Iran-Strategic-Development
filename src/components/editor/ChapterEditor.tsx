'use client';

import type { EditorView } from '@codemirror/view';

import { redo, undo } from '@codemirror/commands';
import { closeSearchPanel, findNext, findPrevious } from '@codemirror/search';
import { type Text } from '@codemirror/state';
import { useTranslations } from 'next-intl';
import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from 'react';
import { toast } from 'sonner';

import { CodeEditor } from '~/components/editor/CodeEditor';
import {
    applyCommand,
    goToLine,
    openSearch,
    replaceText,
    searchWhileTyping,
    setEditable,
    showProblems,
} from '~/components/editor/codemirror';
import { ConflictDialog } from '~/components/editor/ConflictDialog';
import { DraftAlert } from '~/components/editor/DraftAlert';
import { useEditing } from '~/components/editor/EditingProvider';
import { editorAffordances } from '~/components/editor/editorAffordances';
import { EditorNotices } from '~/components/editor/EditorNotices';
import { EditorSearchBar } from '~/components/editor/EditorSearchBar';
import {
    EditorSession,
    SaveAttempt,
    SaveState,
    SessionStatus,
} from '~/components/editor/EditorSession';
import { EditorStatusBar } from '~/components/editor/EditorStatusBar';
import { EditorToolbar } from '~/components/editor/EditorToolbar';
import { FindingsList } from '~/components/editor/FindingsList';
import { HistorySheet } from '~/components/editor/HistorySheet';
import { PdfPane } from '~/components/editor/PdfPane';
import { FailedFile, MissingFile } from '~/components/editor/UnopenedFile';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import {
    ResizableHandle,
    ResizablePanel,
    ResizablePanelGroup,
} from '~/components/ui/resizable';
import { Skeleton } from '~/components/ui/skeleton';
import { useIsMobile } from '~/hooks/use-mobile';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useLeaveGuard } from '~/hooks/useLeaveGuard';
import { useSnapshot } from '~/hooks/useSnapshot';
import { arabicLetterEdits } from '~/lib/book/editing/arabicLetters';
import { pageOfLine } from '~/lib/book/editing/editTargets';
import { countWords } from '~/lib/book/markdown';
import { findingText } from '~/lib/i18n/findingText';

export interface ChapterEditorProps {
    readonly file: string;
    readonly line: null | number;
}

const COUNT_DELAY_MS = 600;
const CHECK_DELAY_MS = 900;
const SERVER_POLL_MS = 5000;

export function ChapterEditor({ file, line }: ChapterEditorProps) {
    const { api, drafts } = useEditing();
    const { snapshot } = useSnapshot();
    const t = useTranslations('editor');
    const checks = useTranslations('checks');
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
    const [view, setView] = useState<EditorView | null>(null);
    const [text, setText] = useState<null | string>(null);
    const [cursor, setCursor] = useState({ column: 1, line: line ?? 1 });
    const isMobile = useIsMobile();
    const [pdfChoice, setPdfChoice] = useState<boolean | null>(null);
    const isPdfOpen = pdfChoice ?? !isMobile;
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [search, setSearch] = useState({
        isOpen: false,
        opened: 0,
        query: '',
    });
    const settledText = useDebouncedValue(text, COUNT_DELAY_MS) ?? text;
    const checkedText = useDebouncedValue(text, CHECK_DELAY_MS);
    const leave = useLeaveGuard(state.isDirty);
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
        if (view) setEditable(view, !state.isLocked);
    }, [state.isLocked, view]);

    useEffect(() => {
        if (!isReady || checkedText === null) return;
        const abort = new AbortController();
        void session.check(checkedText, abort.signal);
        return () => {
            abort.abort();
        };
    }, [checkedText, isReady, session]);

    useEffect(() => {
        if (view) {
            showProblems(view, state.problems, (problem) =>
                findingText(problem, checks),
            );
        }
    }, [checks, state.problems, view]);

    useEffect(() => {
        if (view && line !== null) goToLine(view, line);
    }, [line, view]);

    useEffect(() => {
        if (!view || !isReady) return;
        const poll = async () => {
            if (document.visibilityState !== 'visible') return;
            const next = await session.refresh();
            if (next === null) return;
            replaceText(view, next);
            setText(next);
        };
        const timer = setInterval(() => {
            void poll();
        }, SERVER_POLL_MS);
        const onFocus = () => {
            void poll();
        };
        globalThis.addEventListener('focus', onFocus);
        return () => {
            clearInterval(timer);
            globalThis.removeEventListener('focus', onFocus);
        };
    }, [isReady, session, view]);

    const replaceWith = useCallback(
        (next: null | string) => {
            if (next === null) return;
            if (!view) {
                show(next);
                return;
            }
            replaceText(view, next);
            setText(next);
        },
        [show, view],
    );

    const openAgain = async () => {
        show(await session.open());
    };

    const reloadAfterRestore = async () => {
        if (session.getState().status === SessionStatus.Missing) {
            await openAgain();
        } else {
            replaceWith(await session.reload());
        }
    };

    const save = useCallback(() => {
        if (!view) return;
        const attempt = async () => {
            const outcome = await session.save(view.state.doc.toString());
            if (outcome === SaveAttempt.Locked) {
                toast.info(t('draft.chooseFirst'));
            }
        };
        void attempt();
    }, [session, t, view]);

    const onChange = useCallback(
        (doc: Text) => {
            const value = doc.toString();
            session.changed(value);
            setText(value);
        },
        [session],
    );

    const onCursor = useCallback((lineNumber: number, column: number) => {
        setCursor({ column, line: lineNumber });
    }, []);

    const onSearchChange = useCallback((isOpen: boolean, query: string) => {
        setSearch((current) => ({
            isOpen,
            opened: current.opened,
            query: isOpen && query !== '' ? query : current.query,
        }));
    }, []);

    const startSearch = useCallback(() => {
        if (!view) return;
        const query = openSearch(view, search.query);
        setSearch(({ opened }) => ({
            isOpen: true,
            opened: opened + 1,
            query,
        }));
    }, [search.query, view]);

    const words = useMemo(
        () => (settledText === null ? null : countWords(settledText)),
        [settledText],
    );
    const affordances = editorAffordances(state, settledText ?? '');
    const page = snapshot ? pageOfLine(snapshot, file, cursor.line) : null;

    const draftAlert = state.draft ? (
        <DraftAlert
            draft={state.draft}
            isFileMissing={state.status === SessionStatus.Missing}
            isStale={state.isDraftStale}
            onDiscard={() => {
                session.discardDraft();
            }}
            onRestore={() => {
                replaceWith(session.restoreDraft());
            }}
            others={state.otherDrafts}
        />
    ) : null;

    const historySheet = (
        <HistorySheet
            baseSha={state.base?.sha256 ?? null}
            file={file}
            isDirty={state.isDirty}
            isOpen={isHistoryOpen}
            onOpenChange={setIsHistoryOpen}
            onRestored={() => {
                void reloadAfterRestore();
            }}
        />
    );

    if (state.status === SessionStatus.Missing) {
        return (
            <>
                {draftAlert}
                <MissingFile
                    file={file}
                    onHistory={() => {
                        setIsHistoryOpen(true);
                    }}
                />
                {historySheet}
            </>
        );
    }

    if (state.status === SessionStatus.Failed) {
        return (
            <FailedFile
                failure={state.error}
                hasDraft={state.draft !== null}
                onRetry={() => {
                    void openAgain();
                }}
            />
        );
    }

    return (
        <div className="flex h-[calc(100svh-var(--header-height))] flex-col overflow-hidden md:h-[calc(100svh-var(--header-height)-1rem)] md:rounded-b-xl">
            <EditorToolbar
                canSave={affordances.canSave}
                isLocked={!affordances.canEdit}
                isPdfOpen={isPdfOpen}
                onCommand={(command) => {
                    if (view && affordances.canEdit)
                        applyCommand(view, command);
                }}
                onHistory={() => {
                    setIsHistoryOpen(true);
                }}
                onPdfChange={setPdfChoice}
                onRedo={() => {
                    if (view && affordances.canEdit) redo(view);
                }}
                onSave={save}
                onSearch={startSearch}
                onUndo={() => {
                    if (view && affordances.canEdit) undo(view);
                }}
                save={state.save}
            />
            {view && search.isOpen ? (
                <EditorSearchBar
                    key={search.opened}
                    onClose={() => {
                        closeSearchPanel(view);
                        view.focus();
                    }}
                    onNext={() => {
                        findNext(view);
                    }}
                    onPrevious={() => {
                        findPrevious(view);
                    }}
                    onQueryChange={(query) => {
                        setSearch(({ opened }) => ({
                            isOpen: true,
                            opened,
                            query,
                        }));
                        searchWhileTyping(view, query);
                    }}
                    query={search.query}
                />
            ) : null}
            {draftAlert}
            <EditorNotices state={state} />
            <ResizablePanelGroup
                className="min-h-0 flex-1"
                orientation="horizontal"
            >
                <ResizablePanel defaultSize="58%" minSize="30%">
                    <div className="flex h-full min-w-0 flex-col">
                        <div className="min-h-0 flex-1">
                            {initialText === null ? (
                                <div
                                    className="flex flex-col gap-3 p-6"
                                    dir="rtl"
                                >
                                    <Skeleton className="h-6 w-1/2 self-start" />
                                    <Skeleton className="h-4 w-full" />
                                    <Skeleton className="h-4 w-11/12 self-start" />
                                    <Skeleton className="h-4 w-full" />
                                </div>
                            ) : (
                                <CodeEditor
                                    initialLine={line}
                                    onChange={onChange}
                                    onCursor={onCursor}
                                    onReady={setView}
                                    onSave={save}
                                    onSearch={startSearch}
                                    onSearchChange={onSearchChange}
                                    text={initialText}
                                />
                            )}
                        </div>
                        <FindingsList
                            canFixLetters={affordances.canFixLetters}
                            onFixLetters={() => {
                                if (!view || !affordances.canFixLetters) return;
                                view.dispatch({
                                    changes: arabicLetterEdits(
                                        view.state.doc.toString(),
                                    ),
                                    userEvent: 'input',
                                });
                            }}
                            onGoTo={(target) => {
                                if (!view) return;
                                goToLine(view, target);
                                view.focus();
                            }}
                            problems={state.problems}
                        />
                        <EditorStatusBar
                            column={cursor.column}
                            isDirty={state.isDirty}
                            isKept={state.isKept}
                            line={cursor.line}
                            save={state.save}
                            words={words}
                        />
                    </div>
                </ResizablePanel>
                {isPdfOpen ? (
                    <>
                        <ResizableHandle
                            aria-label={t('pdf.resize')}
                            withHandle
                        />
                        <ResizablePanel defaultSize="42%" minSize="25%">
                            <PdfPane
                                page={page}
                                version={snapshot?.version ?? null}
                            />
                        </ResizablePanel>
                    </>
                ) : null}
            </ResizablePanelGroup>
            <ConflictDialog
                conflict={state.conflict}
                failure={state.error}
                isBusy={state.save === SaveState.Saving}
                mine={text ?? ''}
                onKeepMine={() => {
                    if (view) void session.keepMine(view.state.doc.toString());
                }}
                onTakeTheirs={() => {
                    replaceWith(session.takeTheirs());
                }}
            />
            {historySheet}
            <AlertDialog open={leave.isAsking}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('leave.title')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(
                                state.isKept
                                    ? 'leave.description'
                                    : 'leave.notKept',
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={leave.cancel}>
                            {t('leave.stay')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                if (state.isKept) session.rememberDraft();
                                else session.abandonDraft();
                                leave.confirm();
                            }}
                        >
                            {t('leave.submit')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

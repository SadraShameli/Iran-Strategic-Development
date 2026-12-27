'use client';

import { redo, redoDepth, undo } from '@codemirror/commands';
import type { Text } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import {
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';

import { CodeEditor } from '~/components/editor/CodeEditor';
import {
    applyCommand,
    EditorContent,
    goToLine,
} from '~/components/editor/codemirror';
import { ConflictDialog } from '~/components/editor/ConflictDialog';
import { DraftAlert } from '~/components/editor/DraftAlert';
import { useEditing } from '~/components/editor/EditingProvider';
import { editorAffordances } from '~/components/editor/editorAffordances';
import { EditorNotices } from '~/components/editor/EditorNotices';
import { EditorSearchBar } from '~/components/editor/EditorSearchBar';
import { SaveState, SessionStatus } from '~/components/editor/EditorSession';
import {
    EditorPane,
    EditorStatusBar,
} from '~/components/editor/EditorStatusBar';
import { EditorToolbar } from '~/components/editor/EditorToolbar';
import { FindingsList } from '~/components/editor/FindingsList';
import { GoToLineBar } from '~/components/editor/GoToLineBar';
import { HistorySheet } from '~/components/editor/HistorySheet';
import { LeaveDialog } from '~/components/editor/LeaveDialog';
import { OpeningText } from '~/components/editor/OpeningEditor';
import { PdfPane } from '~/components/editor/PdfPane';
import { showProblems } from '~/components/editor/problemMarks';
import { FailedFile, MissingFile } from '~/components/editor/UnopenedFile';
import { useEditorSession } from '~/components/editor/useEditorSession';
import { useGoToLine } from '~/components/editor/useGoToLine';
import { useTextSearch } from '~/components/editor/useTextSearch';
import {
    ResizableHandle,
    ResizablePanel,
    ResizablePanelGroup,
    useSavedLayout,
} from '~/components/ui/resizable';
import { useUnsavedWork } from '~/hooks/unsavedWork';
import { useDebouncedValue } from '~/hooks/useDebouncedValue';
import { useElementWidthInRem } from '~/hooks/useElementWidth';
import { useLeaveGuard } from '~/hooks/useLeaveGuard';
import { useSnapshot } from '~/hooks/useSnapshot';
import { arabicLetterEdits } from '~/lib/book/editing/arabicLetters';
import { MANIFEST_FILE } from '~/lib/book/editing/contentPath';
import { pageOfLine } from '~/lib/book/editing/editTargets';
import { countWords, headingTitle } from '~/lib/book/markdown';
import { findingText } from '~/lib/i18n/findingText';

export interface ChapterEditorProps {
    readonly file: string;
    readonly line: null | number;
}

const COUNT_DELAY_MS = 600;
const REM_FOR_BOTH = 56;
const TEXT_PANEL = 'text';
const PAGE_PANEL = 'page';

export function ChapterEditor({ file, line }: ChapterEditorProps) {
    const { setOpenedTitle } = useEditing();
    const { snapshot } = useSnapshot();
    const t = useTranslations('editor');
    const checks = useTranslations('checks');
    const [view, setView] = useState<EditorView | null>(null);
    const session = useEditorSession(file, view);
    const { changed, initialText, isForOther, save, state, text } = session;
    const [cursorLine, setCursorLine] = useState(line ?? 1);
    const [measure, width] = useElementWidthInRem();
    const hasRoomForBoth = width !== null && width >= REM_FOR_BOTH;
    const [isPdfWanted, setIsPdfWanted] = useState(true);
    const [pane, setPane] = useState(EditorPane.Text);
    const isPdfBeside = hasRoomForBoth && isPdfWanted;
    const isPageShown = !hasRoomForBoth && pane === EditorPane.Page;
    const layout = useSavedLayout('editor');
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [areProblemsOpen, setAreProblemsOpen] = useState(false);
    const problemsId = useId();
    const textFocus = useRef(false);
    const isBookOrder = file === MANIFEST_FILE;
    const search = useTextSearch(view);
    const { textChanged } = search;
    const lineChoice = useGoToLine(view);
    const settledText = useDebouncedValue(text, COUNT_DELAY_MS) ?? text;
    const leave = useLeaveGuard(state.isDirty && !isForOther);
    useUnsavedWork(
        () =>
            state.isDirty ||
            state.save === SaveState.Saving ||
            (view !== null && redoDepth(view.state) > 0),
        () => state.isKept,
    );

    useEffect(() => {
        if (view) {
            showProblems(view, state.problems, (problem) =>
                findingText(problem, checks, snapshot),
            );
        }
    }, [checks, snapshot, state.problems, view]);

    useEffect(() => {
        if (view && line !== null) goToLine(view, line);
    }, [line, view]);

    useEffect(() => {
        if (!view || isPageShown || !textFocus.current) return;
        textFocus.current = false;
        view.focus();
    }, [isPageShown, view]);

    const title = useMemo(
        () =>
            isBookOrder || settledText === null
                ? null
                : headingTitle(settledText),
        [isBookOrder, settledText],
    );

    useEffect(() => {
        setOpenedTitle(title);
        return () => {
            setOpenedTitle(null);
        };
    }, [setOpenedTitle, title]);

    const onChange = useCallback(
        (doc: Text) => {
            changed(doc);
            textChanged();
        },
        [changed, textChanged],
    );

    const showText = () => {
        setPane(EditorPane.Text);
    };

    const startSearch = () => {
        showText();
        lineChoice.forget();
        search.start();
    };

    const startGoingToLine = () => {
        showText();
        if (search.isOpen) search.close();
        lineChoice.start();
    };

    const goTo = (target: number) => {
        if (!view) return;
        showText();
        goToLine(view, target);
        textFocus.current = isPageShown;
        view.focus();
    };

    const focusText = () => {
        textFocus.current = view === null;
        view?.focus();
    };

    const words = useMemo(
        () => (settledText === null ? null : countWords(settledText)),
        [settledText],
    );
    const affordances = editorAffordances(
        { ...state, isLocked: state.isLocked || isForOther },
        settledText ?? '',
    );
    const page = snapshot ? pageOfLine(snapshot, file, cursorLine) : null;

    const offered = isForOther ? null : state.draft;
    const draftAlert = offered ? (
        <DraftAlert
            draft={offered}
            isFileMissing={state.status === SessionStatus.Missing}
            isMine={state.isDraftMine}
            isStale={state.isDraftStale}
            onDiscard={() => {
                session.discardDraft();
            }}
            onLeave={() => {
                session.leaveDraft();
                focusText();
            }}
            onRestore={() => {
                session.restoreDraft();
                focusText();
            }}
            others={state.otherDrafts}
        />
    ) : null;

    const draftForOther = state.isKeptForOther ? (
        <p
            className="border-b toolbar-inset py-2 text-sm text-muted-foreground"
            role="status"
        >
            {t('draft.forOther')}
        </p>
    ) : null;

    const historySheet = (
        <HistorySheet
            baseSha={
                (state.conflict === null ? state.base : state.conflict.current)
                    ?.sha256 ?? null
            }
            file={file}
            isDirty={state.isDirty}
            isOpen={isHistoryOpen}
            onCloseAutoFocus={(event) => {
                if (!textFocus.current) return;
                event.preventDefault();
                if (view) focusText();
            }}
            onOpenChange={setIsHistoryOpen}
            onRestored={() => {
                textFocus.current = true;
                void session.reloadAfterRestore();
            }}
        />
    );

    if (state.status === SessionStatus.Missing) {
        return (
            <>
                {draftForOther}
                {draftAlert}
                <MissingFile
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
                    void session.openAgain();
                }}
            />
        );
    }

    return (
        <div className="flex h-[calc(100svh-var(--header-height))] flex-col overflow-clip [--bars-above:0px] md:h-[calc(100svh-var(--header-height)-1rem)] md:rounded-b-xl">
            <EditorToolbar
                canSave={affordances.canSave}
                hasFormatting={!isBookOrder}
                isDirty={state.isDirty}
                isLocked={!affordances.canEdit || isPageShown}
                isPdfOpen={hasRoomForBoth ? isPdfWanted : null}
                onCommand={(command) => {
                    if (view && affordances.canEdit)
                        applyCommand(view, command);
                }}
                onHistory={() => {
                    setIsHistoryOpen(true);
                }}
                onPdfChange={setIsPdfWanted}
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
            {isBookOrder ? (
                <p className="border-b toolbar-inset py-2 text-sm text-muted-foreground">
                    {t('picker.manifestHint')}
                </p>
            ) : null}
            {view && search.isOpen ? (
                <EditorSearchBar
                    canReplace={affordances.canEdit}
                    key={search.opened}
                    search={search}
                />
            ) : null}
            {view && lineChoice.isOpen ? (
                <GoToLineBar
                    line={cursorLine}
                    lines={view.state.doc.lines}
                    onClose={lineChoice.close}
                    onGoTo={lineChoice.goTo}
                />
            ) : null}
            {draftForOther}
            {draftAlert}
            <EditorNotices state={state} />
            <div className="relative min-h-0 flex-1" ref={measure}>
                <div
                    className={cn('size-full', isPageShown && 'invisible')}
                    inert={isPageShown}
                >
                    {width === null ? (
                        <OpeningText />
                    ) : (
                        <ResizablePanelGroup
                            orientation="horizontal"
                            {...layout}
                        >
                            <ResizablePanel
                                defaultSize="58%"
                                id={TEXT_PANEL}
                                minSize={hasRoomForBoth ? '31rem' : 0}
                            >
                                {initialText === null ? (
                                    <OpeningText />
                                ) : (
                                    <CodeEditor
                                        content={
                                            isBookOrder
                                                ? EditorContent.BookOrder
                                                : EditorContent.Chapter
                                        }
                                        initialLine={line}
                                        onChange={onChange}
                                        onCursor={setCursorLine}
                                        onGoToLine={startGoingToLine}
                                        onMatches={search.setMatches}
                                        onReady={setView}
                                        onSave={save}
                                        onSearch={startSearch}
                                        onSearchClose={search.forget}
                                        text={initialText}
                                    />
                                )}
                            </ResizablePanel>
                            {isPdfBeside ? (
                                <>
                                    <ResizableHandle
                                        aria-label={t('pdf.resize')}
                                        withHandle
                                    />
                                    <ResizablePanel
                                        defaultSize="42%"
                                        id={PAGE_PANEL}
                                        minSize="22rem"
                                    >
                                        <PdfPane page={page} />
                                    </ResizablePanel>
                                </>
                            ) : null}
                        </ResizablePanelGroup>
                    )}
                </div>
                {isPageShown ? (
                    <div className="absolute inset-0 bg-background">
                        <PdfPane page={page} />
                    </div>
                ) : null}
            </div>
            {areProblemsOpen && state.problems.length > 0 ? (
                <FindingsList
                    book={snapshot}
                    canFixLetters={affordances.canFixLetters}
                    id={problemsId}
                    onFixLetters={() => {
                        if (!view || !affordances.canFixLetters) return;
                        view.dispatch({
                            changes: arabicLetterEdits(
                                view.state.doc.toString(),
                            ),
                            userEvent: 'input',
                        });
                    }}
                    onGoTo={goTo}
                    problems={state.problems}
                />
            ) : null}
            <EditorStatusBar
                areProblemsOpen={areProblemsOpen}
                isKept={state.isDirty && state.isKept}
                onPaneChange={setPane}
                onProblemsChange={setAreProblemsOpen}
                pane={hasRoomForBoth ? null : pane}
                problems={state.isChecked ? state.problems : null}
                problemsId={problemsId}
                words={isBookOrder ? null : words}
            />
            <ConflictDialog
                conflict={isHistoryOpen || isForOther ? null : session.conflict}
                failure={state.error}
                isBookOrder={isBookOrder}
                isBusy={state.save === SaveState.Saving}
                mine={text ?? ''}
                onBack={session.putConflictAside}
                onClosed={focusText}
                onKeepMine={session.keepMine}
                onTakeTheirs={session.takeTheirs}
            />
            {historySheet}
            <LeaveDialog
                isKept={state.isKept}
                leave={leave}
                onClosed={focusText}
                onLeave={session.leaveBehind}
            />
        </div>
    );
}

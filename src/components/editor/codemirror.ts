import {
    defaultKeymap,
    history,
    historyKeymap,
    indentWithTab,
    redo,
} from '@codemirror/commands';
import {
    deleteMarkupBackward,
    insertNewlineContinueMarkupCommand,
    markdown,
    markdownLanguage,
} from '@codemirror/lang-markdown';
import {
    getSearchQuery,
    searchKeymap,
    searchPanelOpen,
} from '@codemirror/search';
import {
    Compartment,
    EditorSelection,
    EditorState,
    type Extension,
    Prec,
    type Text,
    Transaction,
    type TransactionSpec,
} from '@codemirror/state';
import {
    drawSelection,
    EditorView,
    highlightActiveLine,
    highlightActiveLineGutter,
    type KeyBinding,
    keymap,
    lineNumbers,
    tooltips,
} from '@codemirror/view';

import { clipboard } from '~/components/editor/clipboard';
import { composition } from '~/components/editor/composition';
import { editorTheme } from '~/components/editor/editorTheme';
import { lineEdgeKeys } from '~/components/editor/lineEdgeKeys';
import { markup } from '~/components/editor/markup';
import { problemMarks } from '~/components/editor/problemMarks';
import {
    matchesIn,
    type TextMatches,
    textSearch,
} from '~/components/editor/textSearch';
import { typing } from '~/components/editor/typing';
import {
    MarkdownCommand,
    planCommand,
} from '~/lib/book/editing/markdownCommands';
import type { TextDirection } from '~/lib/i18n/Locale';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { MessageKey, Translator } from '~/lib/i18n/Translator';

export enum EditorContent {
    BookOrder = 'book-order',
    Chapter = 'chapter',
}

export interface EditorCallbacks {
    readonly onChange: (doc: Text) => void;
    readonly onCursor: (line: number) => void;
    readonly onGoToLine: () => void;
    readonly onMatches: (matches: null | TextMatches) => void;
    readonly onSave: () => void;
    readonly onSearch: () => void;
    readonly onSearchClose: () => void;
}

export interface EditorLanguage {
    readonly direction: TextDirection;
    readonly format: LocaleFormat;
    readonly t: Translator<'editor'>;
}

const PHRASES = {
    'current match': 'codeMirror.currentMatch',
    'on line': 'codeMirror.onLine',
    'replaced $ matches': 'codeMirror.replacedMatches',
    'replaced match on line $': 'codeMirror.replacedOnLine',
    'Selection deleted': 'codeMirror.selectionDeleted',
} as const satisfies Record<string, MessageKey<'editor'>>;

const UNUSED_SYNTAX = ['Emoji', 'Subscript', 'Superscript'];
const editability = new Compartment();
const past = new Compartment();
const markdownKeys: readonly KeyBinding[] = [
    {
        key: 'Enter',
        run: insertNewlineContinueMarkupCommand({ nonTightLists: false }),
    },
    { key: 'Backspace', run: deleteMarkupBackward },
];

export function applyCommand(view: EditorView, command: MarkdownCommand): void {
    const { from, to } = view.state.selection.main;
    const plan = planCommand(command, view.state.doc.toString(), { from, to });
    view.dispatch({
        changes: plan.edits.map((edit) => ({ ...edit })),
        scrollIntoView: true,
        selection: EditorSelection.range(
            plan.selection.from,
            plan.selection.to,
        ),
        userEvent: 'input',
    });
    view.focus();
}

export function createEditorState(
    text: string,
    callbacks: EditorCallbacks,
    language: EditorLanguage,
    content: EditorContent,
): EditorState {
    return EditorState.create({
        doc: text,
        extensions: extensionsFor(callbacks, language, content),
    });
}

export function goToLine(view: EditorView, line: number): void {
    const target = view.state.doc.line(
        Math.min(Math.max(1, line), view.state.doc.lines),
    );
    view.dispatch({
        effects: EditorView.scrollIntoView(target.from, { y: 'center' }),
        selection: { anchor: target.from },
    });
}

export function refreshText(view: EditorView, text: string): void {
    view.dispatch({
        annotations: Transaction.addToHistory.of(false),
        effects: past.reconfigure([]),
        ...wholeText(view, text),
    });
    view.dispatch({ effects: past.reconfigure(history()) });
}

export function replaceText(view: EditorView, text: string): void {
    view.dispatch(wholeText(view, text));
}

export function setEditable(view: EditorView, isEditable: boolean): void {
    view.dispatch({
        effects: editability.reconfigure(
            isEditable ? [] : EditorState.readOnly.of(true),
        ),
    });
}

function actionKey(key: string, action: () => void): KeyBinding {
    return {
        key,
        preventDefault: true,
        run: () => {
            action();
            return true;
        },
    };
}

function chapterExtensions(): Extension[] {
    return [
        markdown({
            addKeymap: false,
            base: markdownLanguage,
            extensions: { remove: UNUSED_SYNTAX },
        }),
        markup,
        clipboard(),
        Prec.high(keymap.of([...markdownKeys, ...lineEdgeKeys])),
        keymap.of([
            commandKey('Mod-b', MarkdownCommand.Bold),
            commandKey('Mod-i', MarkdownCommand.Italic),
        ]),
    ];
}

function commandKey(key: string, command: MarkdownCommand): KeyBinding {
    return {
        key,
        preventDefault: true,
        run: (view) => {
            if (!view.state.readOnly) applyCommand(view, command);
            return true;
        },
    };
}

function extensionsFor(
    callbacks: EditorCallbacks,
    { direction, format, t }: EditorLanguage,
    content: EditorContent,
): Extension[] {
    const isChapter = content === EditorContent.Chapter;
    return [
        EditorState.phrases.of(phrasesIn(t)),
        lineNumbers({ formatNumber: (line) => format.number(line) }),
        problemMarks,
        highlightActiveLineGutter(),
        past.of(history()),
        drawSelection(),
        highlightActiveLine(),
        tooltips({ position: 'fixed' }),
        EditorView.lineWrapping,
        EditorView.perLineTextDirection.of(isChapter),
        EditorView.contentAttributes.of({
            'aria-label': t(
                isChapter ? 'codeMirror.chapterText' : 'picker.manifest',
            ),
            lang: 'fa',
            tabindex: '0',
        }),
        editability.of([]),
        composition,
        typing,
        textSearch,
        keymap.of([
            actionKey('Mod-s', callbacks.onSave),
            actionKey('Mod-f', callbacks.onSearch),
            actionKey('Mod-Alt-g', callbacks.onGoToLine),
            ...['Mod-g', 'Shift-Mod-g', 'F3', 'Shift-F3'].map((key) => ({
                key,
                run: (view: EditorView) => {
                    if (getSearchQuery(view.state).valid) return false;
                    callbacks.onSearch();
                    return true;
                },
            })),
        ]),
        isChapter ? chapterExtensions() : [],
        editorTheme(direction, !isChapter),
        keymap.of([
            ...searchKeymap,
            ...historyKeymap,
            { key: 'Mod-Shift-z', preventDefault: true, run: redo },
            ...defaultKeymap,
            indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
            const { startState, state } = update;
            if (update.docChanged) callbacks.onChange(state.doc);
            if (update.docChanged || update.selectionSet) {
                callbacks.onCursor(
                    state.doc.lineAt(state.selection.main.head).number,
                );
            }
            if (searchPanelOpen(startState) && !searchPanelOpen(state)) {
                callbacks.onSearchClose();
            }
            if (
                searchPanelOpen(state) &&
                (update.docChanged ||
                    update.selectionSet ||
                    getSearchQuery(startState) !== getSearchQuery(state))
            ) {
                callbacks.onMatches(matchesIn(state));
            }
        }),
    ];
}

function phrasesIn(t: Translator<'editor'>): Record<string, string> {
    return Object.fromEntries(
        Object.entries(PHRASES).map(([phrase, key]) => [phrase, t(key)]),
    );
}

function wholeText(view: EditorView, text: string): TransactionSpec {
    const before = view.state.doc.toString();
    const shortest = Math.min(before.length, text.length);
    let start = 0;
    while (start < shortest && before[start] === text[start]) start += 1;
    let end = 0;
    while (end < shortest - start && before.at(-1 - end) === text.at(-1 - end))
        end += 1;
    return {
        changes: {
            from: start,
            insert: text.slice(start, text.length - end),
            to: before.length - end,
        },
    };
}

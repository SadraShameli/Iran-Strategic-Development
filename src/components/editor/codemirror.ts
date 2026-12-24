import {
    defaultKeymap,
    history,
    historyKeymap,
    indentWithTab,
} from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { type Diagnostic, lintGutter, setDiagnostics } from '@codemirror/lint';
import {
    findNext,
    getSearchQuery,
    openSearchPanel,
    search,
    searchKeymap,
    searchPanelOpen,
    SearchQuery,
    setSearchQuery as searchQueryChange,
} from '@codemirror/search';
import {
    Compartment,
    EditorSelection,
    EditorState,
    type Extension,
    type Text,
} from '@codemirror/state';
import {
    Decoration,
    type DecorationSet,
    drawSelection,
    EditorView,
    highlightActiveLine,
    highlightActiveLineGutter,
    type KeyBinding,
    keymap,
    lineNumbers,
    ViewPlugin,
    type ViewUpdate,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';

import type { CheckProblem } from '~/components/editor/BookApi';
import type { LocaleFormat } from '~/lib/i18n/LocaleFormat';
import type { MessageKey, Translator } from '~/lib/i18n/Translator';

import {
    MarkdownCommand,
    planCommand,
} from '~/lib/book/editing/markdownCommands';
import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';

export interface EditorCallbacks {
    readonly onChange: (doc: Text) => void;
    readonly onCursor: (line: number, column: number) => void;
    readonly onSave: () => void;
    readonly onSearch: () => void;
    readonly onSearchChange: (isOpen: boolean, query: string) => void;
}

export interface EditorLanguage {
    readonly format: LocaleFormat;
    readonly t: Translator<'editor'>;
}

const PHRASES = {
    all: 'codeMirror.all',
    'by word': 'codeMirror.byWord',
    close: 'codeMirror.close',
    'current match': 'codeMirror.currentMatch',
    Diagnostics: 'codeMirror.diagnostics',
    Find: 'codeMirror.find',
    go: 'codeMirror.go',
    'Go to line': 'codeMirror.goToLine',
    'match case': 'codeMirror.matchCase',
    next: 'codeMirror.next',
    'No diagnostics': 'codeMirror.noDiagnostics',
    'on line': 'codeMirror.onLine',
    previous: 'codeMirror.previous',
    regexp: 'codeMirror.regexp',
    replace: 'codeMirror.replace',
    Replace: 'codeMirror.replaceField',
    'replace all': 'codeMirror.replaceAll',
    'replaced $ matches': 'codeMirror.replacedMatches',
    'replaced match on line $': 'codeMirror.replacedOnLine',
    'Selection deleted': 'codeMirror.selectionDeleted',
} as const satisfies Record<string, MessageKey<'editor'>>;

const LONGEST_SELECTED_QUERY = 100;
const AUTO_DIRECTION = Decoration.line({ attributes: { dir: 'auto' } });
const editability = new Compartment();

const markdownStyle = HighlightStyle.define([
    { fontSize: '1.35em', fontWeight: '700', tag: tags.heading1 },
    { fontSize: '1.2em', fontWeight: '700', tag: tags.heading2 },
    { fontSize: '1.1em', fontWeight: '600', tag: tags.heading3 },
    { fontWeight: '600', tag: [tags.heading4, tags.heading5, tags.heading6] },
    { fontWeight: '700', tag: tags.strong },
    { fontStyle: 'italic', tag: tags.emphasis },
    { color: 'var(--muted-foreground)', tag: tags.quote },
    {
        color: 'var(--muted-foreground)',
        tag: [tags.processingInstruction, tags.meta],
    },
    { color: 'var(--primary)', tag: [tags.link, tags.url] },
    { fontFamily: 'var(--font-mono)', tag: tags.monospace },
    { tag: tags.strikethrough, textDecoration: 'line-through' },
]);

const theme = EditorView.theme({
    '&': {
        backgroundColor: 'var(--background)',
        color: 'var(--foreground)',
        fontSize: '1.0625rem',
        height: '100%',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-activeLine': {
        backgroundColor: 'color-mix(in oklch, var(--muted) 55%, transparent)',
    },
    '.cm-activeLineGutter': {
        backgroundColor: 'transparent',
        color: 'var(--foreground)',
    },
    '.cm-content': {
        caretColor: 'var(--foreground)',
        fontFamily: 'var(--font-persian)',
        lineHeight: '2.1',
        padding: '1.5rem 0 40vh',
    },
    '.cm-cursor, .cm-dropCursor': {
        borderInlineStartColor: 'var(--foreground)',
    },
    '.cm-gutters': {
        backgroundColor: 'var(--background)',
        border: 'none',
        color: 'var(--muted-foreground)',
        fontFamily: 'var(--font-sans)',
        fontSize: '0.75rem',
    },
    '.cm-line': { paddingInline: '1.5rem' },
    '.cm-lineNumbers .cm-gutterElement': {
        minWidth: '3ch',
        paddingInline: '0.75rem 0.5rem',
    },
    '.cm-scroller': { overflow: 'auto' },
    '.cm-searchMatch': {
        backgroundColor:
            'color-mix(in oklch, var(--highlight) 55%, transparent)',
        borderRadius: '2px',
    },
    '.cm-searchMatch-selected': { backgroundColor: 'var(--highlight)' },
    '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground':
        {
            backgroundColor:
                'color-mix(in oklch, var(--primary) 18%, transparent)',
        },
    '.cm-tooltip': {
        backgroundColor: 'var(--popover)',
        border: '1px solid var(--border)',
        borderRadius: 'calc(var(--radius) - 2px)',
        color: 'var(--popover-foreground)',
        fontFamily: 'var(--font-sans)',
    },
});

const perLineDirection = ViewPlugin.fromClass(
    class {
        decorations: DecorationSet;

        constructor(view: EditorView) {
            this.decorations = directions(view);
        }

        update(update: ViewUpdate): void {
            if (update.docChanged || update.viewportChanged) {
                this.decorations = directions(update.view);
            }
        }
    },
    { decorations: (plugin) => plugin.decorations },
);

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
): EditorState {
    return EditorState.create({
        doc: text,
        extensions: extensionsFor(callbacks, language),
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

export function openSearch(view: EditorView, lastQuery: string): string {
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to);
    const isQuery =
        selected.trim() !== '' &&
        selected.length <= LONGEST_SELECTED_QUERY &&
        !selected.includes('\n');
    const query = isQuery ? selected : lastQuery;
    openSearchPanel(view);
    searchFor(view, query);
    return query;
}

export function replaceText(view: EditorView, text: string): void {
    const head = Math.min(view.state.selection.main.head, text.length);
    view.dispatch({
        changes: { from: 0, insert: text, to: view.state.doc.length },
        selection: { anchor: head },
    });
}

export function searchWhileTyping(view: EditorView, query: string): void {
    searchFor(view, query);
    view.dispatch({
        selection: { anchor: view.state.selection.main.from },
    });
    findNext(view);
}

export function setEditable(view: EditorView, isEditable: boolean): void {
    view.dispatch({
        effects: editability.reconfigure(
            isEditable ? [] : EditorState.readOnly.of(true),
        ),
    });
}

export function showProblems(
    view: EditorView,
    problems: readonly CheckProblem[],
    describe: (problem: CheckProblem) => string,
): void {
    const { doc } = view.state;
    const diagnostics: Diagnostic[] = [];
    for (const problem of problems) {
        if (problem.line === undefined || problem.line > doc.lines) continue;
        const line = doc.line(problem.line);
        diagnostics.push({
            from: line.from,
            message: describe(problem),
            severity: problem.severity,
            to: line.to,
        });
    }
    view.dispatch(setDiagnostics(view.state, diagnostics));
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

function directions(view: EditorView): DecorationSet {
    const ranges = [];
    for (const { from, to } of view.visibleRanges) {
        let position = from;
        while (position <= to) {
            const line = view.state.doc.lineAt(position);
            ranges.push(AUTO_DIRECTION.range(line.from));
            position = line.to + 1;
        }
    }
    return Decoration.set(ranges, true);
}

function extensionsFor(
    callbacks: EditorCallbacks,
    { format, t }: EditorLanguage,
): Extension[] {
    return [
        EditorState.phrases.of(phrasesIn(t)),
        lineNumbers({ formatNumber: (line) => format.number(line) }),
        highlightActiveLineGutter(),
        history(),
        drawSelection(),
        highlightActiveLine(),
        EditorView.lineWrapping,
        EditorView.perLineTextDirection.of(true),
        EditorView.contentAttributes.of({
            'aria-label': t('codeMirror.chapterText'),
            lang: 'fa',
        }),
        editability.of([]),
        perLineDirection,
        markdown(),
        syntaxHighlighting(markdownStyle),
        search({
            createPanel: () => {
                const dom = document.createElement('div');
                dom.hidden = true;
                return { dom, top: true };
            },
        }),
        lintGutter(),
        theme,
        keymap.of([
            {
                key: 'Mod-s',
                preventDefault: true,
                run: () => {
                    callbacks.onSave();
                    return true;
                },
            },
            {
                key: 'Mod-f',
                preventDefault: true,
                run: () => {
                    callbacks.onSearch();
                    return true;
                },
            },
            commandKey('Mod-b', MarkdownCommand.Bold),
            commandKey('Mod-i', MarkdownCommand.Italic),
            ...searchKeymap,
            ...historyKeymap,
            ...defaultKeymap,
            indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
            if (update.docChanged) callbacks.onChange(update.state.doc);
            if (update.docChanged || update.selectionSet) {
                const head = update.state.selection.main.head;
                const line = update.state.doc.lineAt(head);
                callbacks.onCursor(line.number, head - line.from + 1);
            }
            const before = searchState(update.startState);
            const after = searchState(update.state);
            if (before.isOpen !== after.isOpen) {
                callbacks.onSearchChange(after.isOpen, after.query);
            }
        }),
    ];
}

function phrasesIn(t: Translator<'editor'>): Record<string, string> {
    return Object.fromEntries(
        Object.entries(PHRASES).map(([phrase, key]) => [phrase, t(key)]),
    );
}

function searchFor(view: EditorView, query: string): void {
    const pattern =
        query.trim() === ''
            ? null
            : PersianPattern.compile(query, MatchMode.Substring);
    const source = pattern ? pattern.toRegExp().source : '';
    const searchQuery = new SearchQuery({
        caseSensitive: false,
        regexp: pattern !== null,
        search: source,
    });
    view.dispatch({ effects: searchQueryChange.of(searchQuery) });
}

function searchState(state: EditorState): {
    readonly isOpen: boolean;
    readonly query: string;
} {
    const query = getSearchQuery(state);
    return {
        isOpen: searchPanelOpen(state),
        query: query.regexp ? '' : query.search,
    };
}

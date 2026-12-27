import type { Extension } from '@codemirror/state';

import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';

import type { TextDirection } from '~/lib/i18n/Locale';

import { Severity } from '~/lib/book/checks/Check';

const LINE_HEIGHT = '2.25rem';

const SEVERITY_SHAPE: Readonly<Record<Severity, string>> = {
    [Severity.Error]:
        '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    [Severity.Info]:
        '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    [Severity.Warning]:
        '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
};

const SEVERITY_COLOR: Readonly<Record<Severity, string>> = {
    [Severity.Error]: 'var(--destructive)',
    [Severity.Info]: 'var(--muted-foreground)',
    [Severity.Warning]: 'var(--warning)',
};

const textStyle = HighlightStyle.define([
    { fontWeight: '700', tag: [tags.strong, tags.heading] },
    { fontStyle: 'italic', tag: tags.emphasis },
    {
        color: 'var(--muted-foreground)',
        fontWeight: '400',
        tag: [tags.processingInstruction, tags.meta],
    },
    { tag: [tags.link, tags.url], textDecoration: 'underline' },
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
    '&.cm-focused .cm-activeLineGutter': {
        color: 'var(--foreground)',
        fontWeight: '700',
    },
    '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'transparent' },
    '.cm-content': {
        caretColor: 'var(--foreground)',
        flexGrow: '0',
        fontFamily: 'var(--font-persian)',
        lineHeight: LINE_HEIGHT,
        maxWidth: 'var(--container-text)',
        padding: '1.5rem 0 40vh',
        width: '100%',
    },
    '.cm-cursor, .cm-dropCursor': {
        borderInlineStartColor: 'var(--foreground)',
        borderInlineStartWidth: '2px',
    },
    '.cm-gutters': {
        backgroundColor: 'var(--background)',
        border: 'none',
        color: 'var(--muted-foreground)',
        fontFamily: 'var(--font-sans)',
        fontSize: '0.875rem',
        lineHeight: LINE_HEIGHT,
    },
    '.cm-heading-1': { fontSize: '1.5rem', fontWeight: '700' },
    '.cm-heading-2': { fontSize: '1.3125rem', fontWeight: '700' },
    '.cm-heading-3': { fontSize: '1.1875rem', fontWeight: '700' },
    '.cm-hidden-mark': { fontSize: '0', paddingBlock: '0.75rem' },
    '.cm-line': { paddingInline: '1rem' },
    '.cm-line.cm-quote': {
        borderInlineStart: '3px solid var(--input)',
        paddingInlineStart: '1rem',
    },
    '.cm-line.cm-table-rule': {
        backgroundImage: 'linear-gradient(var(--border), var(--border))',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundSize: 'calc(100% - 2rem) 1px',
    },
    '.cm-lineNumbers .cm-gutterElement': {
        minWidth: '3ch',
        paddingInline: '0.75rem 0.25rem',
    },
    '.cm-list-sign': {
        position: 'relative',
        WebkitTextFillColor: 'transparent',
    },
    '.cm-list-sign::before': {
        content: 'attr(data-sign)',
        inset: '0 -1rem',
        lineHeight: 'normal',
        pointerEvents: 'none',
        position: 'absolute',
        textAlign: 'center',
        WebkitTextFillColor: 'var(--muted-foreground)',
        whiteSpace: 'pre',
    },
    '.cm-panels': { backgroundColor: 'transparent', border: 'none' },
    '.cm-problems': { width: '1.5rem' },
    '.cm-problems .cm-gutterElement': {
        display: 'flex',
        justifyContent: 'center',
        paddingBlockStart: '0.625rem',
    },
    '.cm-scroller': { justifyContent: 'center', overflow: 'auto' },
    '.cm-searchMatch': {
        backgroundColor:
            'color-mix(in oklch, var(--highlight) 55%, transparent)',
        borderRadius: '2px',
    },
    '.cm-searchMatch-selected': { backgroundColor: 'var(--highlight)' },
    '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground':
        { backgroundColor: 'var(--selection)' },
    '.cm-tooltip': {
        backgroundColor: 'var(--foreground)',
        border: 'none',
        borderRadius: 'var(--radius-md)',
        color: 'var(--background)',
        fontFamily: 'var(--font-sans)',
        fontSize: '0.75rem',
        lineHeight: '1.5',
        margin: '0',
        maxWidth: 'min(20rem, calc(100vw - 1rem))',
        padding: '0.375rem 0.625rem',
    },
    '.cm-tooltip .cm-diagnostic': {
        border: 'none',
        margin: '0',
        padding: '0',
    },
    ...Object.fromEntries(
        Object.values(Severity).flatMap((severity) => [
            [`.cm-problem-${severity}`, problemIcon(severity)],
            [
                `.cm-lintRange-${severity}`,
                {
                    backgroundImage: 'none',
                    paddingBottom: '0',
                    textDecoration: `underline wavy ${SEVERITY_COLOR[severity]} 1px`,
                    textUnderlineOffset: '0.45em',
                },
            ],
        ]),
    ),
});

const codeTheme = EditorView.theme({
    '.cm-content': {
        fontFamily: 'var(--font-mono)',
        fontSize: '0.875rem',
        maxWidth: 'none',
    },
});

export function editorTheme(
    direction: TextDirection,
    isCode: boolean,
): Extension {
    return [
        isCode ? codeTheme : syntaxHighlighting(textStyle),
        theme,
        EditorView.theme({ '.cm-tooltip': { direction } }),
    ];
}

function problemIcon(severity: Severity): Record<string, string> {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SEVERITY_SHAPE[severity]}</svg>`;
    return {
        backgroundColor: SEVERITY_COLOR[severity],
        height: '1rem',
        mask: `url('data:image/svg+xml,${encodeURIComponent(svg)}') center / contain no-repeat`,
        width: '1rem',
    };
}

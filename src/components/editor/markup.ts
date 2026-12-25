import { syntaxTree } from '@codemirror/language';
import {
    type EditorState,
    type Extension,
    type Range,
    StateEffect,
} from '@codemirror/state';
import {
    Decoration,
    type DecorationSet,
    type EditorView,
    ViewPlugin,
    type ViewUpdate,
} from '@codemirror/view';

import { MarkKind, markOf, type TextMark } from '~/components/editor/shownText';
import { textDirection } from '~/lib/book/textDirection';
import { TextDirection } from '~/lib/i18n/Locale';

interface LineLook {
    readonly classes: Set<string>;
    isTable: boolean;
}

const REVEAL_DELAY_MS = 400;
const HIDDEN = Decoration.mark({ class: 'cm-hidden-mark' });
const HEADING = /^(?:ATX|Setext)Heading(\d)$/u;

const revealed = StateEffect.define();

class MarkupPlugin {
    #isPressed = false;
    #isStale = false;
    #shown: null | number = null;
    #timer: ReturnType<typeof setTimeout> | undefined;
    readonly #view: EditorView;
    #wasUsed = false;
    #press = (): void => {
        clearTimeout(this.#timer);
        this.#isPressed = true;
        globalThis.addEventListener('pointerup', this.#release);
        globalThis.addEventListener('pointercancel', this.#release);
    };

    #release = (): void => {
        globalThis.removeEventListener('pointerup', this.#release);
        globalThis.removeEventListener('pointercancel', this.#release);
        this.#timer = setTimeout(() => {
            this.#isPressed = false;
            this.#view.dispatch({ effects: revealed.of(null) });
        }, REVEAL_DELAY_MS);
    };

    marks: DecorationSet;

    constructor(view: EditorView) {
        this.#view = view;
        this.marks = marksOf(view, null);
        view.contentDOM.addEventListener('pointerdown', this.#press);
    }

    destroy(): void {
        this.#view.contentDOM.removeEventListener('pointerdown', this.#press);
        clearTimeout(this.#timer);
        globalThis.removeEventListener('pointerup', this.#release);
        globalThis.removeEventListener('pointercancel', this.#release);
    }

    update(update: ViewUpdate): void {
        const { state, view } = update;
        this.#wasUsed ||= view.hasFocus;
        if (update.docChanged && this.#shown !== null) {
            this.#shown = update.changes.mapPos(this.#shown);
        }
        const shown =
            this.#isPressed && !update.docChanged
                ? this.#shown
                : this.#wasUsed
                  ? state.selection.main.head
                  : null;
        this.#isStale ||=
            lineStart(state, shown) !== lineStart(state, this.#shown) ||
            update.docChanged ||
            update.viewportChanged ||
            syntaxTree(update.startState) !== syntaxTree(state);
        this.#shown = shown;
        if (view.composing) {
            this.marks = this.marks.map(update.changes);
        } else if (this.#isStale) {
            this.marks = marksOf(view, shown);
            this.#isStale = false;
        }
    }
}

export const markup: Extension = ViewPlugin.fromClass(MarkupPlugin, {
    decorations: (plugin) => plugin.marks,
});

function lineStart(state: EditorState, position: null | number): null | number {
    return position === null
        ? null
        : state.doc.lineAt(Math.min(position, state.doc.length)).from;
}

function lineStarts(state: EditorState, from: number, to: number): number[] {
    const starts: number[] = [];
    let position = from;
    while (position <= to) {
        const line = state.doc.lineAt(position);
        starts.push(line.from);
        position = line.to + 1;
    }
    return starts;
}

function marksOf(view: EditorView, shown: null | number): DecorationSet {
    const { state } = view;
    const { doc } = state;
    const open = lineStart(state, shown);
    const marks: Range<Decoration>[] = [];
    const looks = new Map<number, LineLook>();
    const isOpen = (position: number) => doc.lineAt(position).from === open;
    const lookAt = (start: number): LineLook => {
        const look = looks.get(start) ?? { classes: new Set(), isTable: false };
        looks.set(start, look);
        return look;
    };
    const dress = (from: number, to: number, className: string) => {
        for (const start of lineStarts(state, from, to)) {
            lookAt(start).classes.add(className);
        }
    };
    for (const visible of view.visibleRanges) {
        for (const start of lineStarts(state, visible.from, visible.to)) {
            lookAt(start);
        }
        syntaxTree(state).iterate({
            ...visible,
            enter: (node) => {
                const { from, name, to } = node;
                const level = HEADING.exec(name)?.[1];
                if (level !== undefined) {
                    dress(from, to, `cm-heading-${level}`);
                } else if (name === 'Blockquote') {
                    dress(from, to, 'cm-quote');
                } else if (name === 'Table') {
                    for (const start of lineStarts(state, from, to)) {
                        const look = lookAt(start);
                        look.isTable = true;
                        look.classes.add('cm-table');
                    }
                }
                const mark = markOf(state, node);
                if (mark === null || mark.from >= mark.to) return;
                if (mark.kind === MarkKind.Sign) {
                    marks.push(sign(mark));
                } else if (!isOpen(mark.from)) {
                    if (mark.kind === MarkKind.Rule) {
                        dress(from, to, 'cm-table-rule');
                    }
                    marks.push(HIDDEN.range(mark.from, mark.to));
                }
            },
        });
    }
    const lines = [...looks].map(([start, look]) =>
        Decoration.line({
            attributes: {
                dir: look.isTable
                    ? TextDirection.RightToLeft
                    : (textDirection(doc.lineAt(start).text) ??
                      TextDirection.RightToLeft),
            },
            class: [...look.classes].join(' '),
        }).range(start),
    );
    return Decoration.set([...lines, ...marks], true);
}

function sign({ from, shown, to }: TextMark): Range<Decoration> {
    return Decoration.mark({
        attributes: { 'data-sign': shown },
        class: 'cm-list-sign',
    }).range(from, to);
}

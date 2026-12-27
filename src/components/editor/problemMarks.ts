import { type Diagnostic, setDiagnostics } from '@codemirror/lint';
import {
    type Extension,
    RangeSet,
    StateEffect,
    StateField,
} from '@codemirror/state';
import {
    type EditorView,
    gutter,
    GutterMarker,
    showTooltip,
    type Tooltip,
} from '@codemirror/view';

import type { CheckProblem } from '~/components/editor/BookApi';
import { worstOf } from '~/components/overview/severity';
import type { Severity } from '~/lib/book/checks/Check';
import { problemSpans } from '~/lib/book/editing/problemSpans';
import { isLocale, Locale } from '~/lib/i18n/Locale';
import { textParts } from '~/lib/i18n/textParts';

interface LineProblems {
    readonly messages: readonly string[];
    readonly position: number;
    readonly severity: Severity;
}

const newMarkers = StateEffect.define<readonly LineProblems[]>();
const newTip = StateEffect.define<null | Tooltip>();

class ProblemMarker extends GutterMarker {
    constructor(readonly problems: LineProblems) {
        super();
    }

    override eq(other: ProblemMarker): boolean {
        return (
            other.problems.severity === this.problems.severity &&
            other.problems.messages.join('\n') ===
                this.problems.messages.join('\n')
        );
    }

    override toDOM(): HTMLElement {
        const icon = document.createElement('div');
        icon.className = `cm-problem cm-problem-${this.problems.severity}`;
        return icon;
    }
}

const markers = StateField.define<RangeSet<ProblemMarker>>({
    create: () => RangeSet.empty,
    update: (current, transaction) => {
        let next = current.map(transaction.changes);
        for (const effect of transaction.effects) {
            if (effect.is(newMarkers)) {
                next = RangeSet.of(
                    effect.value.map((problems) =>
                        new ProblemMarker(problems).range(problems.position),
                    ),
                    true,
                );
            }
        }
        return next;
    },
});

const tip = StateField.define<null | Tooltip>({
    create: () => null,
    provide: (field) => showTooltip.from(field),
    update: (current, transaction) => {
        for (const effect of transaction.effects) {
            if (effect.is(newTip)) return effect.value;
        }
        return transaction.docChanged ? null : current;
    },
});

export const problemMarks: Extension = [
    markers,
    tip,
    gutter({
        class: 'cm-problems',
        domEventHandlers: {
            mouseout: (view) => {
                if (view.state.field(tip) !== null) {
                    view.dispatch({ effects: newTip.of(null) });
                }
                return false;
            },
            mouseover: (view, line, event) => {
                const { target } = event;
                if (!(target instanceof Element)) return false;
                const icon = target.closest('.cm-problem');
                if (icon !== null) showTip(view, line.from, icon);
                return false;
            },
        },
        markers: (view) => view.state.field(markers),
    }),
];

export function showProblems(
    view: EditorView,
    problems: readonly CheckProblem[],
    describe: (problem: CheckProblem) => string,
): void {
    const { doc } = view.state;
    const diagnostics: Diagnostic[] = [];
    const byLine = new Map<number, LineProblems>();
    for (const problem of problems) {
        if (problem.line === undefined || problem.line > doc.lines) continue;
        const line = doc.line(problem.line);
        const message = describe(problem);
        const { messages = [], severity = problem.severity } =
            byLine.get(line.from) ?? {};
        byLine.set(line.from, {
            messages: [...messages, message],
            position: line.from,
            severity: worstOf(severity, problem.severity),
        });
        for (const { from, to } of problemSpans(problem, line.text)) {
            diagnostics.push({
                from: line.from + from,
                message,
                renderMessage: () => marked(message),
                severity: problem.severity,
                to: line.from + to,
            });
        }
    }
    view.dispatch(setDiagnostics(view.state, diagnostics), {
        effects: newMarkers.of([...byLine.values()]),
    });
}

function marked(message: string): HTMLElement {
    const text = document.createElement('p');
    const { lang } = document.documentElement;
    if (isLocale(lang) && lang === Locale.Persian) {
        text.textContent = message;
        return text;
    }
    text.append(
        ...textParts(message).map((part) => {
            if (!part.isPersian) return part.text;
            const persian = document.createElement('bdi');
            persian.lang = Locale.Persian;
            persian.textContent = part.text;
            return persian;
        }),
    );
    return text;
}

function showTip(view: EditorView, position: number, icon: Element): void {
    const messages: string[] = [];
    view.state.field(markers).between(position, position, (_, __, marker) => {
        messages.push(...marker.problems.messages);
    });
    view.dispatch({
        effects: newTip.of({
            above: true,
            clip: false,
            create: () => {
                const dom = document.createElement('div');
                dom.className = 'cm-problem-tip';
                dom.append(...messages.map(marked));
                return { dom, getCoords: () => icon.getBoundingClientRect() };
            },
            pos: position,
        }),
    });
}

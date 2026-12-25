import { EditorView } from '@codemirror/view';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { CheckProblem } from '~/components/editor/BookApi';

import { problemMarks, showProblems } from '~/components/editor/problemMarks';
import { Severity } from '~/lib/book/checks/Check';

function problem(
    line: number | undefined,
    severity: Severity,
    message: string,
): CheckProblem {
    return {
        code: 'stale-reference',
        file: 'content/book/garden.md',
        message,
        severity,
        ...(line !== undefined && { line }),
    };
}

function tip(): string[] {
    return [...document.querySelectorAll('.cm-problem-tip p')].map(
        ({ textContent }) => textContent,
    );
}

describe('the signs beside the lines', () => {
    let view: EditorView;

    beforeEach(() => {
        view = new EditorView({
            doc: 'باغ\nخاک\nآب',
            extensions: [problemMarks],
            parent: document.body,
        });
    });

    afterEach(() => {
        view.destroy();
        document.body.replaceChildren();
    });

    function show(...problems: readonly CheckProblem[]): void {
        showProblems(view, problems, ({ message }) => message);
    }

    function signs(): string[] {
        return [...view.dom.querySelectorAll('.cm-problem')].map(
            ({ className }) => className.replace('cm-problem cm-problem-', ''),
        );
    }

    it('show the worst problem of a line, in any order', () => {
        show(
            problem(1, Severity.Warning, 'یک'),
            problem(1, Severity.Info, 'دو'),
            problem(2, Severity.Info, 'سه'),
            problem(3, Severity.Warning, 'چهار'),
            problem(3, Severity.Error, 'پنج'),
        );

        expect(signs()).toEqual(['warning', 'info', 'error']);
    });

    it('leave out problems without a line and go when they are solved', () => {
        show(
            problem(undefined, Severity.Error, 'یک'),
            problem(9, Severity.Error, 'دو'),
        );
        expect(signs()).toEqual([]);

        show(problem(2, Severity.Warning, 'سه'));
        expect(signs()).toEqual(['warning']);
        show();
        expect(signs()).toEqual([]);
    });

    it('tell every message of the line under the mouse', () => {
        show(
            problem(1, Severity.Warning, 'نخست'),
            problem(1, Severity.Info, 'سپس'),
        );
        const sign = view.dom.querySelector('.cm-problem');
        expect(tip()).toEqual([]);

        sign?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        expect(tip()).toEqual(['نخست', 'سپس']);

        view.dom
            .querySelector('.cm-problem')
            ?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
        expect(tip()).toEqual([]);
    });
});

import { describe, expect, it } from 'vitest';

import {
    applyPlan,
    MarkdownCommand,
    planCommand,
} from '~/lib/book/editing/markdownCommands';

function run(
    command: MarkdownCommand,
    marked: string,
): { selected: string; text: string } {
    const from = marked.indexOf('[');
    const to = marked.indexOf(']') - 1;
    const text = marked.replace('[', '').replace(']', '');
    const result = applyPlan(text, planCommand(command, text, { from, to }));
    return {
        selected: result.text.slice(result.selection.from, result.selection.to),
        text: result.text,
    };
}

describe('headings', () => {
    it('turns the line into a section heading and back', () => {
        expect(run(MarkdownCommand.Heading2, 'متن\nسا[]ختار\nپایان').text).toBe(
            'متن\n## ساختار\nپایان',
        );
        expect(run(MarkdownCommand.Heading2, '## ساخ[]تار').text).toBe(
            'ساختار',
        );
    });

    it('switches the heading level', () => {
        expect(run(MarkdownCommand.Heading3, '## [ساختار]').text).toBe(
            '### ساختار',
        );
    });
});

describe('inline emphasis', () => {
    it('wraps the selection in bold or italic and selects the words', () => {
        expect(run(MarkdownCommand.Bold, 'این [مهم] است')).toEqual({
            selected: 'مهم',
            text: 'این **مهم** است',
        });
        expect(run(MarkdownCommand.Italic, 'این [مهم] است').text).toBe(
            'این *مهم* است',
        );
    });

    it('removes emphasis that is already there', () => {
        expect(run(MarkdownCommand.Bold, 'این **[مهم]** است').text).toBe(
            'این مهم است',
        );
    });

    it('leaves the cursor between new markers', () => {
        const result = run(MarkdownCommand.Bold, 'این []است');

        expect(result.text).toBe('این ****است');
        expect(result.selected).toBe('');
    });
});

describe('line prefixes', () => {
    it('quotes every selected line and unquotes them again', () => {
        expect(run(MarkdownCommand.Quote, '[یک\nدو]').text).toBe('> یک\n> دو');
        expect(run(MarkdownCommand.Quote, '[> یک\n> دو]').text).toBe('یک\nدو');
    });

    it('makes bulleted and numbered lists, replacing the other kind', () => {
        expect(run(MarkdownCommand.BulletList, '[یک\nدو]').text).toBe(
            '- یک\n- دو',
        );
        expect(
            run(MarkdownCommand.NumberedList, '[- یک\n- دو\n\n- سه]').text,
        ).toBe('1. یک\n2. دو\n\n3. سه');
        expect(run(MarkdownCommand.BulletList, '[- یک\n- دو]').text).toBe(
            'یک\nدو',
        );
    });

    it('does not take in the next line when the selection ends at its start', () => {
        expect(run(MarkdownCommand.Quote, '[یک\n]دو').text).toBe('> یک\nدو');
    });
});

describe('insertions', () => {
    it('inserts a half-space in place of the selection', () => {
        const result = run(MarkdownCommand.HalfSpace, 'می[ ]شود');

        expect(result.text).toBe('می‌شود');
        expect(result.selected).toBe('');
    });

    it('inserts a table on its own lines and selects the first header', () => {
        const result = run(MarkdownCommand.Table, 'متن[]');

        expect(result.text).toBe(
            'متن\n\n| ستون ۱ | ستون ۲ |\n| --- | --- |\n|  |  |\n',
        );
        expect(result.selected).toBe('ستون ۱');
    });
});

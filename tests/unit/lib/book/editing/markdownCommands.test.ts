import { markdownLanguage } from '@codemirror/lang-markdown';
import { describe, expect, it } from 'vitest';

import {
    applyPlan,
    MarkdownCommand,
    planCommand,
} from '~/lib/book/editing/markdownCommands';
import { plainText } from '~/lib/book/markdown';

function looseStars(text: string): string {
    let rest = '';
    let end = 0;
    markdownLanguage.parser.parse(text).iterate({
        enter: ({ from, name, to }) => {
            if (name !== 'EmphasisMark') return;
            rest += text.slice(end, from);
            end = to;
        },
    });
    return (rest + text.slice(end)).replaceAll(/[^*]/gu, '');
}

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

function withoutStars(text: string): string {
    return text.replaceAll('*', '');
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

describe('emphasis in every place', () => {
    it.each([
        ['این [جامع ]است', 'این **جامع** است'],
        ['این[ جامع ]است', 'این **جامع** است'],
        ['[یک\n\nدو]', '**یک**\n\n**دو**'],
        [
            '[یک\n\n## دو\n\n- سه\n- چهار]',
            '**یک**\n\n## **دو**\n\n- **سه**\n- **چهار**',
        ],
        ['[> یک\n> دو]', '> **یک\n> دو**'],
        ['[۱. یک]', '**۱. یک**'],
        ['[1. یک]', '1. **یک**'],
        ['[یک\\\nدو]', '**یک\\\nدو**'],
        ['[یک\\\n]دو', '**یک**\\\nدو'],
        [
            '| [یک | دو |\n| --- | --- |\n| سه] |  |',
            '| **یک** | **دو** |\n| --- | --- |\n| **سه** |  |',
        ],
        ['یک **دو** [سه]', 'یک **دو** **سه**'],
        ['یک [دو **سه** چهار]', 'یک **دو سه چهار**'],
        ['یک [دو **سه] چهار**', 'یک **دو سه چهار**'],
        ['می[«رود»]ند', 'می«**رود**»ند'],
        ['*یک [دو* سه]', '***یک دو* سه**'],
    ])('makes %j bold as %j', (before, after) => {
        expect(run(MarkdownCommand.Bold, before).text).toBe(after);
    });

    it.each([
        ['این [**مهم**] است', 'این مهم است'],
        ['**یک [دو] سه**', '**یک** دو **سه**'],
        ['**[یک] دو**', 'یک **دو**'],
        ['[**یک**\n\n**دو**]', 'یک\n\nدو'],
        ['***[یک]***', '*یک*'],
        ['**یک\\\n[دو]**', '**یک**\\\nدو'],
    ])('makes %j normal again as %j', (before, after) => {
        expect(run(MarkdownCommand.Bold, before).text).toBe(after);
    });

    it('removes the empty marks with a second press', () => {
        expect(run(MarkdownCommand.Bold, 'این **[]**است').text).toBe('این است');
        expect(run(MarkdownCommand.Italic, 'این *[]*است').text).toBe('این است');
        expect(run(MarkdownCommand.Italic, 'این **[]**است').text).toBe(
            'این ******است',
        );
    });

    it('goes on after the bold words when pressed at their end', () => {
        const text = 'این **مهم** است';
        const at = text.indexOf('** است');

        expect(
            planCommand(MarkdownCommand.Bold, text, { from: at, to: at }),
        ).toEqual({ edits: [], selection: { from: at + 2, to: at + 2 } });
    });

    it('starts after the mark of the line, never before it', () => {
        expect(run(MarkdownCommand.Bold, '[]- یک').text).toBe('- ****یک');
        expect(run(MarkdownCommand.Bold, '[]## یک').text).toBe('## ****یک');
    });

    it('leaves a selection without words alone', () => {
        expect(run(MarkdownCommand.Bold, 'یک[ ]دو').text).toBe('یک دو');
        expect(run(MarkdownCommand.Bold, 'یک[\n\n]دو').text).toBe('یک\n\nدو');
    });

    it('selects the same words again, so that a second press undoes the first', () => {
        const texts = [
            'یک [دو] سه',
            '[یک\n\nدو]',
            '- [یک\n- دو]',
            '**یک [دو] سه**',
            '[یک **دو** سه]',
        ];
        for (const marked of texts) {
            for (const command of [
                MarkdownCommand.Bold,
                MarkdownCommand.Italic,
            ]) {
                const text = marked.replaceAll(/[[\]]/gu, '');
                const once = applyPlan(
                    text,
                    planCommand(command, text, {
                        from: marked.indexOf('['),
                        to: marked.indexOf(']') - 1,
                    }),
                );
                const twice = applyPlan(
                    once.text,
                    planCommand(command, once.text, once.selection),
                );
                const thrice = applyPlan(
                    twice.text,
                    planCommand(command, twice.text, twice.selection),
                );
                expect(twice.text).not.toBe(once.text);
                expect(plainText(twice.text)).toBe(plainText(text));
                expect(thrice.text).toBe(once.text);
            }
        }
    });

    it.each([MarkdownCommand.Bold, MarkdownCommand.Italic])(
        '%s leaves no loose star wherever the selection starts and ends',
        (command) => {
            const text =
                '## عنوان *یک*\n\nمتن «نخست»، **دوم** و سوم.\\\n← چهارم **پنجم ششم**\n\n- مورد *یک*\n- **مورد دو**؛\n\n| الف | **ب** |\n| --- | --- |\n| پ ت |  |\n';
            for (let from = 0; from < text.length; from += 1) {
                for (let to = from + 1; to <= text.length; to += 3) {
                    const result = applyPlan(
                        text,
                        planCommand(command, text, { from, to }),
                    );
                    expect(withoutStars(result.text)).toBe(withoutStars(text));
                    expect(looseStars(result.text)).toBe('');
                }
            }
        },
    );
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

describe('lists and headings together', () => {
    it.each([
        [
            MarkdownCommand.NumberedList,
            '[یک\n\n## عنوان\n\nدو\nسه]',
            '1. یک\n\n## عنوان\n\n1. دو\n2. سه',
        ],
        [
            MarkdownCommand.BulletList,
            '[یک\n\n## عنوان\n\nدو]',
            '- یک\n\n## عنوان\n\n- دو',
        ],
        [
            MarkdownCommand.BulletList,
            '[- یک\n\n## عنوان\n\n- دو]',
            'یک\n\n## عنوان\n\nدو',
        ],
        [MarkdownCommand.NumberedList, '[## عنوان]', '## عنوان'],
        [MarkdownCommand.NumberedList, '[| یک |\n| --- |]', '| یک |\n| --- |'],
        [MarkdownCommand.NumberedList, '[۱. یک\n۲. دو]', '1. یک\n2. دو'],
        [MarkdownCommand.NumberedList, '[۱. یک]', '1. یک'],
        [MarkdownCommand.NumberedList, '[۳. یک\n۴. دو]', '1. یک\n2. دو'],
        [MarkdownCommand.BulletList, '[۱. یک\n۲. دو]', '- یک\n- دو'],
        [MarkdownCommand.BulletList, '[۱۴۰۳. سال باغ]', '- ۱۴۰۳. سال باغ'],
        [
            MarkdownCommand.BulletList,
            '[۱۴۰۱. آغاز\n۱۴۰۲. میوه]',
            '- ۱۴۰۱. آغاز\n- ۱۴۰۲. میوه',
        ],
        [
            MarkdownCommand.NumberedList,
            '[۱۴۰۱. آغاز\n۱۴۰۲. میوه]',
            '1. ۱۴۰۱. آغاز\n2. ۱۴۰۲. میوه',
        ],
        [
            MarkdownCommand.NumberedList,
            '[۱۴۰۳. سال باغ\nدو]',
            '1. ۱۴۰۳. سال باغ\n2. دو',
        ],
        [
            MarkdownCommand.BulletList,
            '[1. یک\n   1. درون\n2. دو]',
            '- یک\n   - درون\n- دو',
        ],
        [
            MarkdownCommand.NumberedList,
            '[- یک\n  - درون\n  - باز\n- دو\n  - تازه]',
            '1. یک\n   1. درون\n   2. باز\n2. دو\n   1. تازه',
        ],
        [MarkdownCommand.NumberedList, '- یک\n[  - درون]', '- یک\n  1. درون'],
        [MarkdownCommand.BulletList, '[- یک\n  - درون]', 'یک\nدرون'],
        [MarkdownCommand.Heading2, '[  - یک]', '## یک'],
        [MarkdownCommand.Heading2, '[- یک]', '## یک'],
        [MarkdownCommand.Heading2, '[> یک]', '## یک'],
        [MarkdownCommand.Heading3, '[۱. یک]', '### ۱. یک'],
        [MarkdownCommand.Heading2, '[| یک |]', '| یک |'],
    ])('%s turns %j into %j', (command, before, after) => {
        expect(run(command, before).text).toBe(after);
    });
});

describe('insertions', () => {
    it('inserts a half-space in place of the selection', () => {
        const result = run(MarkdownCommand.HalfSpace, 'می[ ]شود');

        expect(result.text).toBe('می‌شود');
        expect(result.selected).toBe('');
    });

    it('writes one half-space, however often it is pressed', () => {
        expect(run(MarkdownCommand.HalfSpace, 'می‌[]شود').text).toBe('می‌شود');
        expect(run(MarkdownCommand.HalfSpace, 'می[]‌شود').text).toBe('می‌شود');
    });

    it('joins the words of a selection and never removes them', () => {
        expect(run(MarkdownCommand.HalfSpace, 'او [می شود] و')).toEqual({
            selected: 'می‌شود',
            text: 'او می‌شود و',
        });
        expect(run(MarkdownCommand.HalfSpace, '[می‌ شود ]و').text).toBe(
            'می‌شود و',
        );
        expect(run(MarkdownCommand.HalfSpace, 'یک [کلمه] و')).toEqual({
            selected: 'کلمه',
            text: 'یک کلمه و',
        });
        expect(run(MarkdownCommand.HalfSpace, '[- خانه ها\n- باغ]').text).toBe(
            '- خانه‌ها\n- باغ',
        );
    });

    it.each([
        ['یک\n[]\nدو', 'یک\n\nTABLE\n\nدو'],
        ['یک[]\nدو\n\nسه', 'یک\nدو\n\nTABLE\n\nسه'],
        ['[]', 'TABLE\n'],
    ])('keeps a table in %j apart from the text around it', (before, after) => {
        expect(run(MarkdownCommand.Table, before).text).toBe(
            after.replace(
                'TABLE',
                '| ستون ۱ | ستون ۲ |\n| --- | --- |\n|  |  |',
            ),
        );
    });

    it('inserts a table on its own lines and selects the first header', () => {
        const result = run(MarkdownCommand.Table, 'متن[]');

        expect(result.text).toBe(
            'متن\n\n| ستون ۱ | ستون ۲ |\n| --- | --- |\n|  |  |\n',
        );
        expect(result.selected).toBe('ستون ۱');
    });
});

describe('a text that begins with empty lines', () => {
    const texts = ['\n', '\nباغ', '\n\nباغ', '\n# باغ\n\nخاک', '\n\n- باغ'];

    it.each(Object.values(MarkdownCommand))(
        'takes %s with every selection',
        (command) => {
            for (const text of texts) {
                for (let from = 0; from <= text.length; from += 1) {
                    for (let to = from; to <= text.length; to += 1) {
                        const plan = planCommand(command, text, { from, to });
                        for (const edit of plan.edits) {
                            expect(edit.from).toBeGreaterThanOrEqual(0);
                            expect(edit.to).toBeGreaterThanOrEqual(edit.from);
                            expect(edit.to).toBeLessThanOrEqual(text.length);
                        }
                    }
                }
            }
        },
    );

    it('gets bold and lists where the cursor stands', () => {
        expect(run(MarkdownCommand.Bold, '\n# [باغ]').text).toBe('\n# **باغ**');
        expect(run(MarkdownCommand.Bold, '[]\nباغ').text).toBe('****\nباغ');
        expect(run(MarkdownCommand.BulletList, '\n[]باغ').text).toBe('\n- باغ');
    });
});

describe('emphasis that is written with underscores', () => {
    it('gets stars around what stays marked', () => {
        expect(run(MarkdownCommand.Italic, '_[باغ] و خاک_').text).toBe(
            'باغ *و خاک*',
        );
        expect(run(MarkdownCommand.Bold, '__[باغ] و خاک__').text).toBe(
            'باغ **و خاک**',
        );
        expect(run(MarkdownCommand.Bold, '__[باغ]__').text).toBe('باغ');
    });
});

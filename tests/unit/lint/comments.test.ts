import stylelint from 'stylelint';
import { describe, expect, it, vi } from 'vitest';

import stylelintConfig from '../../../.stylelintrc.js';
import plugin from '../../../lint/plugin';

const loc = { end: { column: 9, line: 1 }, start: { column: 0, line: 1 } };

function isAllowed(value: string): boolean {
    const report = vi.fn();
    plugin.rules['no-comments']
        .create({
            report,
            sourceCode: { getAllComments: () => [{ loc, value }] },
        })
        .Program();
    return report.mock.calls.length === 0;
}

describe('the comments that may stay in the code', () => {
    it.each([
        ' @ts-expect-error the types of the package are wrong',
        ' turbopackIgnore: true ',
        "* @type {import('stylelint').Rule} ",
    ])('are read by a tool of the project: %s', (comment) => {
        expect(isAllowed(comment)).toBe(true);
    });

    it.each([
        ' eslint-disable-next-line no-console',
        ' prettier-ignore',
        ' why this is so',
    ])('go when no tool of the project reads them: %s', (comment) => {
        expect(isAllowed(comment)).toBe(false);
    });
});

describe('the comments that may stay in the styles', () => {
    it.each([
        ['stylelint-disable-line color-no-invalid-hex', 0],
        ['prettier-ignore', 1],
    ])('counts what is wrong with %s', async (comment, count) => {
        const { results } = await stylelint.lint({
            code: `a {\n    color: red; /* ${comment} */\n}\n`,
            config: stylelintConfig,
        });

        expect(
            results.flatMap(({ warnings }) =>
                warnings.filter(({ rule }) => rule === 'local/no-comments'),
            ),
        ).toHaveLength(count);
    });
});

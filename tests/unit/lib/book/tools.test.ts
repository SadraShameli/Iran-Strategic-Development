import { describe, expect, it } from 'vitest';

import {
    brewInstall,
    compareVersions,
    parseVersion,
    Tool,
    TOOL_REQUIREMENTS,
} from '~/lib/book/tools';

describe('TOOL_REQUIREMENTS', () => {
    it('names the Homebrew formula, the oldest supported version and the purpose of every tool', () => {
        expect(TOOL_REQUIREMENTS).toEqual({
            [Tool.Pandoc]: {
                formula: 'pandoc',
                minimumVersion: '3.12.0',
                purpose: 'imports the Drive documents',
            },
            [Tool.Typst]: {
                formula: 'typst',
                minimumVersion: '0.15.0',
                purpose: 'builds the PDF on the site',
            },
        });
    });
});

describe('brewInstall', () => {
    it('writes the Homebrew command for one or more formulas', () => {
        expect(brewInstall(['typst'])).toBe('brew install typst');
        expect(brewInstall(['typst', 'pandoc', 'unzip'])).toBe(
            'brew install typst pandoc unzip',
        );
    });
});

describe('parseVersion', () => {
    it.each([
        ['typst 0.15.1 (9dfd3a08)', '0.15.1'],
        ['pandoc 3.12.1\nFeatures: +server +lua', '3.12.1'],
        ['v24.21.0\n', '24.21.0'],
        ['no version here', null],
        ['', null],
    ])('reads %j as %s', (output, expected) => {
        expect(parseVersion(output)).toBe(expected);
    });
});

describe('compareVersions', () => {
    it.each([
        ['0.15.1', '0.15.0', 1],
        ['0.15.0', '0.15.0', 0],
        ['0.9.0', '0.15.0', -1],
        ['3.11.9', '3.12.0', -1],
        ['26.11.1', '20.9.0', 1],
        ['20.9', '20.9.0', 0],
    ])('compares %s with %s', (a, b, expected) => {
        expect(Math.sign(compareVersions(a, b))).toBe(expected);
    });
});

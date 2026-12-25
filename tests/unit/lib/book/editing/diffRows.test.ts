import { describe, expect, it } from 'vitest';

import {
    changeSummary,
    collapseUnchanged,
    DiffLineKind,
    diffStats,
    inlineDiff,
    sideBySideDiff,
} from '~/lib/book/editing/diffRows';

const BEFORE = 'یک\nدو\nسه\nچهار\n';
const AFTER = 'یک\nدو تازه\nسه\nپنج\nچهار\n';

describe('inlineDiff', () => {
    it('lists kept, removed and added lines with their numbers', () => {
        expect(
            inlineDiff(BEFORE, AFTER).map(
                (line) => `${line.kind} ${String(line.number)} ${line.text}`,
            ),
        ).toEqual([
            'same 1 یک',
            'removed 2 دو',
            'added 2 دو تازه',
            'same 3 سه',
            'added 4 پنج',
            'same 5 چهار',
        ]);
    });

    it('marks the changed words of a changed line', () => {
        const marked = inlineDiff(
            'این گلدان سبز است\n',
            'همین گلدان سبز است\n',
        );

        expect(
            marked.map((line) =>
                line.segments
                    .filter((segment) => segment.isChanged)
                    .map((segment) => segment.text),
            ),
        ).toEqual([['این'], ['همین']]);
    });
});

describe('sideBySideDiff', () => {
    it('pairs a changed line with its new version and marks the changed words', () => {
        const rows = sideBySideDiff(BEFORE, AFTER);
        const changed = rows[1];

        expect(rows).toHaveLength(5);
        expect(changed?.before?.text).toBe('دو');
        expect(changed?.after?.text).toBe('دو تازه');
        expect(
            changed?.after?.segments
                .filter((segment) => segment.isChanged)
                .map((segment) => segment.text.trim()),
        ).toEqual(['تازه']);
        expect(rows[3]?.before).toBeNull();
        expect(rows[3]?.after?.kind).toBe(DiffLineKind.Added);
    });

    it('shows identical texts as unchanged rows', () => {
        expect(
            sideBySideDiff('a\nb', 'a\nb').every(
                (row) => row.before?.kind === DiffLineKind.Same,
            ),
        ).toBe(true);
    });
});

describe('diffStats', () => {
    it('counts added and removed lines', () => {
        expect(diffStats(BEFORE, AFTER)).toEqual({ added: 2, removed: 1 });
    });

    it('does not count empty lines', () => {
        expect(diffStats('یک\n', 'یک\n\nدو\n\n')).toEqual({
            added: 1,
            removed: 0,
        });
    });
});

describe('collapseUnchanged', () => {
    it('folds long runs of unchanged lines, keeping context around changes', () => {
        const before = Array.from(
            { length: 20 },
            (_, index) => `خط ${String(index)}`,
        ).join('\n');
        const after = before.replace('خط 10', 'خط ده');

        const rows = collapseUnchanged(inlineDiff(before, after), 2);

        expect(
            rows.map((row) =>
                'hidden' in row ? `… ${String(row.hidden)}` : row.text,
            ),
        ).toEqual([
            '… 8',
            'خط 8',
            'خط 9',
            'خط 10',
            'خط ده',
            'خط 11',
            'خط 12',
            '… 7',
        ]);
    });
});

describe('changeSummary', () => {
    it('quotes the first change with the words before it', () => {
        expect(
            changeSummary(
                '# باغ\n\nگلدان را در آفتاب بگذارید.\n',
                '# باغ\n\nگلدان را در سایه بگذارید.\n',
            ),
        ).toEqual({
            added: 1,
            excerpt: 'گلدان را در سایه بگذارید.',
            removed: 1,
        });
    });

    it('starts close to a change deep inside a long paragraph', () => {
        const words = 'یک دو سه چهار '.repeat(40);
        const { excerpt } = changeSummary(`${words}\n`, `${words}گلدان تازه\n`);

        expect(excerpt).toContain('گلدان تازه');
        expect(excerpt.startsWith('…')).toBe(true);
        expect(excerpt.length).toBeLessThanOrEqual(100);
    });

    it('quotes what was taken away when nothing was added', () => {
        expect(changeSummary('یک\n## دو\n', 'یک\n')).toEqual({
            added: 0,
            excerpt: 'دو',
            removed: 1,
        });
    });

    it('has nothing to quote when only empty lines changed', () => {
        expect(changeSummary('یک\n', 'یک\n\n')).toEqual({
            added: 0,
            excerpt: '',
            removed: 0,
        });
    });
});

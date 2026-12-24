import { describe, expect, it } from 'vitest';

import { Severity } from '~/lib/book/checks/Check';
import { parseTypstDiagnostics } from '~/lib/book/diagnostics';

describe('parseTypstDiagnostics', () => {
    it('reads located errors and warnings in the short format', () => {
        expect(
            parseTypstDiagnostics(
                'typst/book.typ:12:5: error: unknown variable: foo\ncontent/book/book.yml:3:1: warning: unknown font family: nosuchfont\n',
            ),
        ).toEqual([
            {
                column: 5,
                file: 'typst/book.typ',
                line: 12,
                message: 'unknown variable: foo',
                severity: Severity.Error,
            },
            {
                column: 1,
                file: 'content/book/book.yml',
                line: 3,
                message: 'unknown font family: nosuchfont',
                severity: Severity.Warning,
            },
        ]);
    });

    it('reads a diagnostic without a location', () => {
        expect(
            parseTypstDiagnostics(
                'error: input file not found (searched at missing.typ)',
            ),
        ).toEqual([
            {
                message: 'input file not found (searched at missing.typ)',
                severity: Severity.Error,
            },
        ]);
    });

    it('adds hints to the diagnostic they belong to', () => {
        expect(
            parseTypstDiagnostics(
                'book.typ:2:6: error: unexpected argument\nhint: remove the argument',
            ),
        ).toMatchObject([
            { message: 'unexpected argument (hint: remove the argument)' },
        ]);
    });

    it('ignores watch status lines and blank lines', () => {
        expect(
            parseTypstDiagnostics(
                '\nwatching typst/book.typ\n[10:00:00] compiling ...\n[10:00:01] compiled successfully in 300 ms\n',
            ),
        ).toEqual([]);
    });
});

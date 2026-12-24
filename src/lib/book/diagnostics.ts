import type { Diagnostic } from '~/lib/book/snapshot';

import { Severity } from '~/lib/book/checks/Check';

const LOCATED =
    /^(?<file>.+?):(?<line>\d+):(?<column>\d+): (?<severity>error|warning): (?<message>.*)$/u;
const UNLOCATED = /^(?<severity>error|warning): (?<message>.*)$/u;
const HINT = /^hint: (?<hint>.*)$/u;

export function parseTypstDiagnostics(output: string): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];
    for (const line of output.split(/\r?\n/u)) {
        const located = LOCATED.exec(line)?.groups;
        const unlocated =
            located === undefined ? UNLOCATED.exec(line)?.groups : undefined;
        const hint = HINT.exec(line)?.groups?.hint;
        if (located !== undefined) {
            diagnostics.push({
                column: Number(located.column),
                file: located.file ?? '',
                line: Number(located.line),
                message: located.message ?? '',
                severity: severityOf(located.severity),
            });
        } else if (unlocated !== undefined) {
            diagnostics.push({
                message: unlocated.message ?? '',
                severity: severityOf(unlocated.severity),
            });
        } else if (hint !== undefined) {
            const previous = diagnostics.pop();
            if (previous !== undefined) {
                diagnostics.push({
                    ...previous,
                    message: `${previous.message} (hint: ${hint})`,
                });
            }
        }
    }
    return diagnostics;
}

function severityOf(severity: string | undefined): Severity {
    return severity === 'warning' ? Severity.Warning : Severity.Error;
}

import type { Ora } from 'ora';

import { ui } from '~/cli/ui';
import { formatCount } from '~/lib/book/corpus/displayText';
import { FileChange, type ImportPlan } from '~/lib/book/corpus/researchArchive';

const CHANGE_MARKS: Readonly<Record<FileChange, string>> = {
    [FileChange.Create]: '+',
    [FileChange.Delete]: '-',
    [FileChange.Update]: '~',
};
const MILLISECONDS_PER_SECOND = 1000;

export function finishedIn(started: number, isDryRun: boolean): string {
    const seconds = (
        (performance.now() - started) /
        MILLISECONDS_PER_SECOND
    ).toFixed(1);
    return isDryRun
        ? `Dry run finished in ${seconds}s: nothing was written`
        : `Imported into the database in ${seconds}s`;
}

export function printResearchPlan(plan: ImportPlan): void {
    ui.heading('Research archive');
    ui.note(
        `${countChanges(plan, FileChange.Create)} new, ${countChanges(plan, FileChange.Update)} changed, ${countChanges(plan, FileChange.Delete)} removed, ${formatCount(plan.unchanged)} unchanged`,
    );
    for (const { change, path } of plan.changes) {
        ui.muted(`  ${CHANGE_MARKS[change]} ${path}`);
    }
}

export async function withSpinner<T>(
    text: string,
    failure: string,
    work: (spinner: Ora) => Promise<T>,
): Promise<T> {
    const spinner = ui.spinner(text).start();
    try {
        const result = await work(spinner);
        spinner.stop();
        return result;
    } catch (error) {
        spinner.fail(failure);
        throw error;
    }
}

function countChanges(plan: ImportPlan, change: FileChange): string {
    return formatCount(
        plan.changes.filter((planned) => planned.change === change).length,
    );
}

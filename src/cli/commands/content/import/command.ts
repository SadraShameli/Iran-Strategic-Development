import type { ArgsDef, ParsedArgs } from 'citty';

import path from 'node:path';
import { z } from 'zod';

import type { ContentImportResult } from '~/server/book/ContentImporter';

import { withSpinner } from '~/cli/base/spinner';
import { ui } from '~/cli/base/ui';
import { CliCommand } from '~/cli/CliCommand';
import { finishedIn, printResearchPlan } from '~/cli/importOutput';
import { withDatabase } from '~/cli/withDatabase';
import { countOf, formatCount } from '~/lib/book/corpus/displayText';

const importArgs = {
    dryRun: {
        description: 'Print what would change and write nothing',
        type: 'boolean',
    },
    folder: {
        description:
            'Folder that holds book/ with book.yml, research/ with INDEX.md, or both; it is only read',
        required: true,
        type: 'positional',
    },
    yes: {
        description:
            'Also replace texts of a book that is already in the database, and delete what the folder does not have',
        type: 'boolean',
    },
} as const satisfies ArgsDef;

const folderInput = z.string().trim().min(1, 'Give the content folder');

class ImportContentCommand extends CliCommand<typeof importArgs> {
    readonly args = importArgs;
    readonly meta = {
        description:
            'Load a content folder, the book and its research, into the database',
        name: 'import',
    };

    protected async execute(
        args: ParsedArgs<typeof importArgs>,
    ): Promise<void> {
        const folder = path.resolve(this.parse(folderInput, args.folder));
        const isDryRun = args.dryRun === true;
        const started = performance.now();
        const result = await withSpinner(
            `Importing ${folder}`,
            'Could not import the folder',
            () =>
                withDatabase(async () => {
                    const { ContentImporter } =
                        await import('~/server/book/ContentImporter');
                    return new ContentImporter().run({
                        canOverwrite: args.yes === true,
                        folder,
                        isDryRun,
                    });
                }),
        );
        printBook(result.book);
        if (result.research !== null) printResearchPlan(result.research.plan);
        ui.success(finishedIn(started, isDryRun));
    }
}

function printBook(book: ContentImportResult['book']): void {
    if (book === null) return;
    ui.heading('Book');
    ui.note(
        `${countOf(book.files, 'file')} read, ${formatCount(book.changed.length)} new or changed, ${formatCount(book.removed.length)} removed`,
    );
    for (const file of book.changed) ui.muted(`  ~ ${file}`);
    for (const file of book.removed) ui.muted(`  - ${file}`);
}

const command = new ImportContentCommand().toCommand();

export default command;

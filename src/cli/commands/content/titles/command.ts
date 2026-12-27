import type { ArgsDef, ParsedArgs } from 'citty';

import path from 'node:path';
import { z } from 'zod';

import { withSpinner } from '~/cli/base/spinner';
import { ui } from '~/cli/base/ui';
import { CliCommand } from '~/cli/CliCommand';
import { withDatabase } from '~/cli/withDatabase';
import { countOf } from '~/lib/book/corpus/displayText';

const titlesArgs = {
    dryRun: {
        description: 'Print what would change and write nothing',
        type: 'boolean',
    },
    file: {
        description:
            'YAML file with an English and a Dutch title for each Persian one: "<title>": { en: …, nl: … }',
        required: true,
        type: 'positional',
    },
    yes: {
        description: 'Write the missing titles into the book',
        type: 'boolean',
    },
} as const satisfies ArgsDef;

const fileInput = z.string().trim().min(1, 'Give the file with the titles');

class TitlesCommand extends CliCommand<typeof titlesArgs> {
    readonly args = titlesArgs;
    readonly meta = {
        description:
            'Fill in the English and Dutch titles the book does not have yet',
        name: 'titles',
    };

    protected async execute(
        args: ParsedArgs<typeof titlesArgs>,
    ): Promise<void> {
        const file = path.resolve(this.parse(fileInput, args.file));
        const isDryRun = args.dryRun === true;
        const { filled, isWritten, kept, missing, unused } = await withSpinner(
            `Reading ${file}`,
            'Could not fill in the titles',
            () =>
                withDatabase(async () => {
                    const { TranslationImporter } =
                        await import('~/server/book/TranslationImporter');
                    return new TranslationImporter().run({
                        canWrite: args.yes === true && !isDryRun,
                        file,
                    });
                }),
        );
        printTitles('Filled in', '+', filled);
        printTitles('Already translated', '=', kept);
        printTitles('In the file, but not in the book', '?', unused);
        printTitles('In the book, without a translation', '-', missing);
        if (filled.length === 0) {
            ui.success('Nothing to fill in');
        } else if (isWritten) {
            ui.success(`Wrote ${countOf(filled.length, 'title')} to the book`);
        } else if (isDryRun) {
            ui.success('Dry run finished: nothing was written');
        } else {
            throw new Error(
                'Nothing was written. Run again with --yes to write these titles to the book.',
            );
        }
    }
}

function printTitles(
    heading: string,
    mark: string,
    titles: readonly string[],
): void {
    if (titles.length === 0) return;
    ui.heading(`${heading}: ${countOf(titles.length, 'title')}`);
    for (const title of titles) ui.muted(`  ${mark} ${title}`);
}

const command = new TitlesCommand().toCommand();

export default command;

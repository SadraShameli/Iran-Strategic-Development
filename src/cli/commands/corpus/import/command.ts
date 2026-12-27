import path from 'node:path';

import type { ArgsDef, ParsedArgs } from 'citty';
import { z } from 'zod';

import { withSpinner } from '~/cli/base/spinner';
import { ui } from '~/cli/base/ui';
import { CliCommand } from '~/cli/CliCommand';
import { finishedIn, printResearchPlan } from '~/cli/importOutput';
import { withDatabase } from '~/cli/withDatabase';
import { countOf, formatCount } from '~/lib/book/corpus/displayText';
import type { ResearchImporter } from '~/server/book/ResearchImporter';

const importArgs = {
    dryRun: {
        description: 'Print what would change and write nothing',
        type: 'boolean',
    },
    inputs: {
        description:
            'Drive export folders or .zip downloads; they are only read',
        required: false,
        type: 'positional',
        valueHint: 'inputs...',
    },
    titles: {
        description:
            'JSON file with titles that need their own name: [{"title", "kind", "slug"}]',
        type: 'string',
        valueHint: 'file',
    },
    yes: {
        description:
            'Also delete research documents that are no longer in the export',
        type: 'boolean',
    },
} as const satisfies ArgsDef;

const importInput = z.object({
    canReplace: z.boolean(),
    inputs: z
        .array(z.string().trim().min(1))
        .min(1, 'Give at least one export folder or .zip download'),
    isDryRun: z.boolean(),
    titles: z.string().trim().min(1).optional(),
});

type Importer = Pick<ResearchImporter, 'run'>;

export class ImportCommand extends CliCommand<typeof importArgs> {
    readonly args = importArgs;
    readonly meta = {
        description:
            'Import a Google Drive export into the research archive as cleaned Markdown',
        name: 'import',
    };

    constructor(
        private readonly openImporter: () => Promise<Importer> = researchImporter,
    ) {
        super();
    }

    protected async execute(
        args: ParsedArgs<typeof importArgs>,
    ): Promise<void> {
        const { canReplace, inputs, isDryRun, titles } = this.parse(
            importInput,
            {
                canReplace: args.yes === true,
                inputs: args._,
                isDryRun: args.dryRun === true,
                titles: args.titles,
            },
        );
        const started = performance.now();
        const result = await withSpinner(
            'Reading the export',
            'Could not import the export',
            async (spinner) => {
                const importer = await this.openImporter();
                return importer.run(
                    {
                        canReplace,
                        inputs: inputs.map((input) => path.resolve(input)),
                        isDryRun,
                        ...(titles !== undefined && {
                            titles: path.resolve(titles),
                        }),
                    },
                    (done, total) => {
                        spinner.text = `Converting documents ${done}/${total}`;
                    },
                );
            },
        );
        printResearchPlan(result.plan);
        ui.note(
            `${formatCount(result.cached)} of ${countOf(result.documents, 'document')} came from the conversion cache`,
        );
        ui.note(
            `Removed ${countOf(result.removedBlocks, 'block')} of pasted text, leftover notes, separators and empty headings`,
        );
        ui.success(finishedIn(started, isDryRun));
    }
}

const command = new ImportCommand().toCommand();

export default command;

async function researchImporter(): Promise<Importer> {
    const { ResearchImporter } = await import('~/server/book/ResearchImporter');
    const importer = new ResearchImporter();
    return {
        run: (...request) => withDatabase(() => importer.run(...request)),
    };
}

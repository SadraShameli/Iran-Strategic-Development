import path from 'node:path';

import type { Seed } from '~/cli/base/seed-group';
import { ContentImporter } from '~/server/book/ContentImporter';
import { ContentStore } from '~/server/book/ContentStore';

const SAMPLE_BOOK = path.join('tests', 'fixtures', 'sample-book');

export const SEEDS: readonly Seed[] = [{ name: 'book', run: seedBook }];

async function seedBook(): Promise<void> {
    if (!(await new ContentStore().isEmpty())) return;
    await new ContentImporter().run({
        canOverwrite: false,
        folder: path.resolve(SAMPLE_BOOK),
        isDryRun: false,
    });
}

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';
import { writeDocx } from '~tests/stubs/writeDocx';

import { PandocMarkdown } from '~/server/book/PandocMarkdown';

const pandoc = new PandocMarkdown();
const hasPandoc = (await pandoc.find()) !== null;
const workspace = await mkdtemp(path.join(tmpdir(), 'pandoc-tables-'));
const GRID_TABLE = [
    '+-----------+------------------+',
    '| گیاه      | نیاز             |',
    '+===========+==================+',
    '| ریحان     | بند نخست         |',
    '|           |                  |',
    '|           | بند دوم          |',
    '+-----------+------------------+',
    '| نعناع     | - یک             |',
    '|           | - دو             |',
    '+-----------+------------------+',
    '',
].join('\n');

afterAll(async () => {
    await rm(workspace, { force: true, recursive: true });
});

describe.skipIf(!hasPandoc)('pandoc tables (needs Pandoc)', () => {
    it('keeps a table whose cells hold several paragraphs or a list as a Markdown table', async () => {
        const docx = path.join(workspace, 'table.docx');
        await writeDocx(docx, GRID_TABLE);

        const markdown = await pandoc.toMarkdown(docx);

        expect(markdown).not.toContain('[TABLE]');
        expect(markdown).toMatch(/\| ریحان +\| بند نخست \/ بند دوم +\|/u);
        expect(markdown).toMatch(/\| نعناع +\| یک \/ دو +\|/u);
    });
});

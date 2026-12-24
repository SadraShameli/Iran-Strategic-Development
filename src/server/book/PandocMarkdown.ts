import 'server-only';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertAbsolutePath } from '~/server/book/files';
import { PandocTool } from '~/server/book/PandocTool';

export interface DocxToMarkdown {
    fingerprint(): Promise<string>;
    toMarkdown(docxPath: string): Promise<string>;
}

const PANDOC_FILTER = fileURLToPath(
    new URL('pandoc/flatten-table-cells.lua', import.meta.url),
);

const CONVERSION_ARGUMENTS = [
    '-f',
    'docx',
    '-t',
    'gfm-raw_html',
    '--wrap=none',
    '--lua-filter',
];
const TABLE_PLACEHOLDER = /^\[TABLE\]$/mu;
const UNKNOWN_VERSION = 'unknown';

export class PandocMarkdown extends PandocTool implements DocxToMarkdown {
    private fingerprinting: Promise<string> | undefined;

    private async computeFingerprint(): Promise<string> {
        const [version, filter] = await Promise.all([
            this.version(),
            readFile(PANDOC_FILTER, 'utf8'),
        ]);
        return createHash('sha256')
            .update(
                JSON.stringify({
                    arguments: [
                        ...CONVERSION_ARGUMENTS,
                        path.basename(PANDOC_FILTER),
                    ],
                    filter,
                    version: version ?? UNKNOWN_VERSION,
                }),
            )
            .digest('hex');
    }

    fingerprint(): Promise<string> {
        this.fingerprinting ??= this.computeFingerprint();
        return this.fingerprinting;
    }

    async toMarkdown(docxPath: string): Promise<string> {
        assertAbsolutePath(docxPath, this.command);
        const markdown = await this.execute([
            ...CONVERSION_ARGUMENTS,
            PANDOC_FILTER,
            docxPath,
        ]);
        if (TABLE_PLACEHOLDER.test(markdown)) {
            throw new Error(
                `pandoc could not write a table in ${path.basename(docxPath)} as Markdown; check that table in Word`,
            );
        }
        return markdown;
    }
}

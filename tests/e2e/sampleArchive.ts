import { appendFile, cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { SAMPLE_BOOK } from '~tests/stubs/sampleBook';

const EXTRA_DOCUMENTS = 24;
const FIXTURE_DOCUMENTS = 8;
export const SAMPLE_DOCUMENTS = FIXTURE_DOCUMENTS + EXTRA_DOCUMENTS;

const FOLDER = 'unclassified';
const FIRST_LINE = 4;

export async function writeContentFolder(folder: string): Promise<void> {
    await cp(SAMPLE_BOOK.content, folder, {
        preserveTimestamps: true,
        recursive: true,
    });
    const research = path.join(folder, 'research');
    await mkdir(path.join(research, FOLDER), { recursive: true });
    const documents = Array.from({ length: EXTRA_DOCUMENTS }, (_, index) =>
        extraDocument(index + 1),
    );
    await Promise.all([
        appendFile(
            path.join(research, 'INDEX.md'),
            `\n## Unclassified documents (${String(EXTRA_DOCUMENTS)})\n\n${documents
                .map(({ entry }) => entry)
                .join('\n')}`,
        ),
        ...documents.map(({ file, text }) =>
            writeFile(path.join(research, file), text),
        ),
    ]);
}

function extraDocument(number: number) {
    const file = `${FOLDER}/seed-card-${String(number)}.md`;
    const title = `کارت بذر ${String(number)}`;
    return {
        entry: `### «${title}»\n\n\`${file}\` · ${String(number)} words\n\n- lines ${String(FIRST_LINE)}–${String(FIRST_LINE + 2)}: ${title}\n`,
        file,
        text: `---\ntitle: ${title}\n---\n# ${title}\n\n${'بذر '.repeat(number).trim()}\n`,
    };
}

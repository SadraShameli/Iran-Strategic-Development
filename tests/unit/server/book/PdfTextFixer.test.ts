import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { fixPdfText } from '~/server/book/PdfTextFixer';

describe('fixPdfText', () => {
    let directory: string | undefined;

    afterEach(async () => {
        vi.restoreAllMocks();
        if (directory) await rm(directory, { force: true, recursive: true });
        directory = undefined;
    });

    it('leaves a file it cannot patch untouched and says so', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
            return;
        });
        directory = await mkdtemp(path.join(tmpdir(), 'pdf-fixer-'));
        const file = path.join(directory, 'odd.pdf');
        await writeFile(file, '%PDF-1.7\nstartxref\n9\n');

        await fixPdfText(file);

        expect(await readFile(file, 'utf8')).toBe('%PDF-1.7\nstartxref\n9\n');
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('ignores a file that is not a PDF without a warning', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
            return;
        });
        directory = await mkdtemp(path.join(tmpdir(), 'pdf-fixer-'));
        const file = path.join(directory, 'note.pdf');
        await writeFile(file, 'a build');

        await fixPdfText(file);

        expect(await readFile(file, 'utf8')).toBe('a build');
        expect(warn).not.toHaveBeenCalled();
    });
});

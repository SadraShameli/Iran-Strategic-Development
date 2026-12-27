import { readFile, rename, writeFile } from 'node:fs/promises';
import 'server-only';

import {
    patchGlyphText,
    PdfPatchError,
} from '~/lib/book/pdf/PdfGlyphTextPatch';
import { captureError, FaultPlace } from '~/server/captureError';

const PDF_HEADER = '%PDF-';

export async function fixPdfText(file: string): Promise<void> {
    const original = new Uint8Array(await readFile(file));
    if (
        !new TextDecoder()
            .decode(original.subarray(0, PDF_HEADER.length))
            .startsWith(PDF_HEADER)
    ) {
        return;
    }
    let fixed: Uint8Array;
    try {
        fixed = await patchGlyphText(original);
    } catch (error) {
        if (!(error instanceof PdfPatchError)) throw error;
        captureError(
            error,
            FaultPlace.Book,
            `The letters in ${file} could not be made readable`,
        );
        return;
    }
    if (fixed === original) return;
    const temporary = `${file}.fixing`;
    await writeFile(temporary, fixed);
    await rename(temporary, file);
}

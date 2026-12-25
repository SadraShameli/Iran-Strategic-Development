import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { classifyFileName } from '~/lib/book/corpus/classifyFileName';
import {
    INDEX_FILE,
    renderResearchFile,
    researchFilePath,
} from '~/lib/book/corpus/researchArchive';
import {
    readResearchText,
    type ResearchText,
} from '~/lib/book/research/researchText';

export interface ResearchFixture {
    readonly file: string;
    readonly id: string;
    readonly text: string;
}

export const FINLAND_BODY = [
    '## نظام آموزشی فنلاند',
    '',
    'آموزش در فنلاند رایگان است و آموزش عمومی نه سال طول می‌کشد.',
    '',
    'معلمان فنلاند آموزشي دانشگاهی می‌بینند.',
    '',
].join('\n');

const RC_BODY = [
    '# P16-RC02 ـ مرز آموزش',
    '',
    '**آموزش** عمومی و دانش‌آموزان.',
    '',
].join('\n');

const SHA256 = 'a'.repeat(64);

export function researchFixture(
    fileName: string,
    body: string,
): ResearchFixture {
    const classification = classifyFileName(fileName);
    return {
        file: researchFilePath(classification.id),
        id: classification.id,
        text: renderResearchFile({ body, classification, sha256: SHA256 }).text,
    };
}

export function researchTextOf(id: string, source: string): ResearchText {
    const reading = readResearchText(id, source);
    let step = reading.next();
    while (step.done !== true) step = reading.next();
    return step.value;
}

export function sampleArchive(): readonly ResearchFixture[] {
    return [
        researchFixture('فنلاند.docx', FINLAND_BODY),
        researchFixture('P16-RC02.docx', RC_BODY),
    ];
}

export function sampleIndex(): string {
    return [
        '# Research archive',
        '',
        '## RC dossiers (1)',
        '',
        '### «P16-RC02»',
        '',
        '`rc/p16-rc02.md` · 4 words',
        '',
        '- lines 9–11: P16-RC02 ـ مرز آموزش',
        '',
        '## Country studies (1)',
        '',
        '### «فنلاند»',
        '',
        '`countries/finland.md` · 20 words',
        '',
        '- lines 9–13: نظام آموزشی فنلاند',
        '',
    ].join('\n');
}

export async function writeResearchArchive(
    researchRoot: string,
    files: readonly ResearchFixture[] = sampleArchive(),
    index: null | string = sampleIndex(),
): Promise<void> {
    await Promise.all(
        files.map(async ({ file, text }) => {
            const target = path.join(researchRoot, file);
            await mkdir(path.dirname(target), { recursive: true });
            await writeFile(target, text);
        }),
    );
    if (index === null) {
        return;
    }

    await mkdir(researchRoot, { recursive: true });
    await writeFile(path.join(researchRoot, INDEX_FILE), index);
}

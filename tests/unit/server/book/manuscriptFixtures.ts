import {
    CONTENT_DIRECTORY,
    MANIFEST_FILE,
} from '~/lib/book/editing/contentPath';
import { sha256Of } from '~/server/book/atomicFiles';
import { Manuscript, type ManuscriptFile } from '~/server/book/Manuscript';

export const UPDATED_AT = new Date('2026-12-01T08:00:00.000Z');

export const GARDEN_MANIFEST = `title: باغ
contents:
    - part: خاک
      chapters:
          - planned: true
          - part-2/one.md
          - part-2/missing.md
`;

export function manuscriptOf(
    manifest: null | string,
    chapters: Readonly<Record<string, string>> = {},
): Manuscript {
    const files = Object.entries(chapters).map(([name, text]) =>
        manuscriptFile(`${CONTENT_DIRECTORY}/${name}`, text),
    );
    return new Manuscript(
        manifest === null
            ? files
            : [...files, manuscriptFile(MANIFEST_FILE, manifest)],
    );
}

function manuscriptFile(path: string, text: string): ManuscriptFile {
    return { path, sha256: sha256Of(text), text, updatedAt: UPDATED_AT };
}

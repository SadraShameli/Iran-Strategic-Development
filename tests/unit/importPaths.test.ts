import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { expect, it } from 'vitest';

const TESTS = path.join(process.cwd(), 'tests');
const CLIMBING =
    /(?:\bfrom\s+|\bimport\s+|\b(?:doMock|import|importActual|mock)(?:<[^>]*>)?\(\s*)'(?<name>\.\.\/[^']+)'/gu;

it('names a helper of the tests by its alias, so that a file can move', async () => {
    const files = await readdir(TESTS, { recursive: true });
    const found = await Promise.all(
        files
            .filter((file) => /\.tsx?$/u.test(file))
            .map(async (file) => {
                const place = path.join(TESTS, file);
                const code = await readFile(place, 'utf8');
                return code
                    .matchAll(CLIMBING)
                    .map(({ groups }) => groups?.name ?? '')
                    .filter((name) =>
                        path
                            .join(path.dirname(place), name)
                            .startsWith(`${TESTS}${path.sep}`),
                    )
                    .map((name) => `${file} > ${name}`)
                    .toArray();
            }),
    );

    expect(found.flat()).toEqual([]);
});

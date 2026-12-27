import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const FRONT = path.join(
    import.meta.dirname,
    '../../../src/app/[locale]/(front)',
);

describe('the pages for everyone', () => {
    it.each(['page.tsx', 'contact/page.tsx'])(
        '%s is loaded ahead without work for the server',
        async (page) => {
            const source = await readFile(path.join(FRONT, page), 'utf8');

            expect(source).toContain("export const ensureStatic = 'prefetch';");
            expect(source).not.toContain("from 'next/headers'");
            expect(source).not.toContain('connection()');
        },
    );
});

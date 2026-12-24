import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const DASHBOARD = path.join(
    import.meta.dirname,
    '../../../src/app/[locale]/(dashboard)',
);
const names = await readdir(DASHBOARD, { recursive: true });
const pages = names.filter((name) =>
    /(?:^|\/)(?:layout|page)\.tsx$/u.test(name),
);

describe('the pages behind the login', () => {
    it('are the layout and at least the five known pages', () => {
        expect(pages.length).toBeGreaterThanOrEqual(6);
    });

    it.each(pages)('%s asks for a member itself', async (page) => {
        const source = await readFile(path.join(DASHBOARD, page), 'utf8');
        const [, body = ''] = source.split('export default async function', 2);

        expect(body).toContain('requireMember()');
    });
});

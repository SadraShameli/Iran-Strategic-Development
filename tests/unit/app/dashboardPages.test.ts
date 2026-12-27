import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const DASHBOARD = path.join(
    import.meta.dirname,
    '../../../src/app/[locale]/(dashboard)',
);
const names = await readdir(DASHBOARD, { recursive: true });
const pages = names.filter((name) =>
    /(?:^layout|(?:^|\/)page)\.tsx$/u.test(name),
);

const views = pages.filter(
    (name) => name.endsWith('page.tsx') && !name.includes('[...missing]'),
);

describe('the pages behind the login', () => {
    it('have layouts of their own only to hand over texts', async () => {
        const own = names.filter((name) => name.endsWith('/layout.tsx'));
        const sources = await Promise.all(
            own.map((name) => readFile(path.join(DASHBOARD, name), 'utf8')),
        );

        expect(own).toHaveLength(4);
        for (const [index, source] of sources.entries()) {
            const [page = ''] = own[index]?.split('/', 1) ?? [];
            expect(source).toContain(
                `return <PageTexts page="${page}">{children}</PageTexts>;`,
            );
        }
    });

    it('are the layout and at least the five known pages', () => {
        expect(pages.length).toBeGreaterThanOrEqual(6);
    });

    it.each(pages)('%s asks for a member itself', async (page) => {
        const source = await readFile(path.join(DASHBOARD, page), 'utf8');
        const [, body = ''] = source.split('export default async function', 2);

        expect(body).toContain('requireMember()');
    });

    it.each(views)(
        '%s shows its shape while it loads in a folder of its own, so a missing address does not',
        (page) => {
            const folder = path.dirname(page);

            expect(names).toContain(path.join(folder, 'loading.tsx'));
            expect(path.basename(folder)).toBe('(view)');
        },
    );
});

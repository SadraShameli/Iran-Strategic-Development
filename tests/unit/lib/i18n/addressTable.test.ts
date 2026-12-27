import { readdir } from 'node:fs/promises';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { DashboardRoute } from '~/components/dashboard/navigation';
import { HOME_PATH, LOGIN_PATH } from '~/lib/access/privateRoutes';
import { EDIT_PATH } from '~/lib/book/editing/editTargets';
import { CONTACT_PATH, PRIVACY_PATH } from '~/lib/site/contact';

const PAGES = path.join(process.cwd(), 'src/app/[locale]');
const PAGE_FILE = 'page.tsx';
const GROUP = /^\(.+\)$/u;

describe('the addresses the site links to', () => {
    let pages: ReadonlySet<string>;

    beforeAll(async () => {
        const files = await readdir(PAGES, { recursive: true });
        pages = new Set(
            files
                .filter((file) => path.basename(file) === PAGE_FILE)
                .map((file) => {
                    const folders = path.dirname(file).split(path.sep);
                    const words = folders.filter(
                        (folder) => folder !== '.' && !GROUP.test(folder),
                    );
                    return `/${words.join('/')}`;
                }),
        );
    });

    it.each([
        '/',
        ...Object.values(DashboardRoute),
        CONTACT_PATH,
        EDIT_PATH,
        HOME_PATH,
        LOGIN_PATH,
        PRIVACY_PATH,
    ])('have a page: %s', (address) => {
        expect(pages).toContain(address);
    });
});

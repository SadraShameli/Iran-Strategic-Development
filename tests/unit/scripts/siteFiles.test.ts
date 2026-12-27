import { describe, expect, it } from 'vitest';

import { isReadByServer } from '../../../scripts/program/site-files';

describe('the files inside the compiled site', () => {
    it.each([
        '.next/BUILD_ID',
        '.next/required-server-files.json',
        '.next/server/app/en.html',
        '.next/server/app/[locale]/page.js',
        '.next/static/chunks/0a1b.js',
    ])('hold %s, which the server reads', (file) => {
        expect(isReadByServer(file, '.next')).toBe(true);
    });

    it.each([
        '.next/node_modules/prettier-3c69/index.mjs',
        '.next/server/chunks/ssr/0a1b.js',
        '.next/server/app/[locale]/page.js.map',
        '.next/server/app/[locale]/page.js.nft.json',
    ])('leave out %s', (file) => {
        expect(isReadByServer(file, '.next')).toBe(false);
    });

    it('follow another output folder', () => {
        const file = '.next-e2e/server/chunks/0a1b.js';

        expect(isReadByServer(file, '.next-e2e')).toBe(false);
    });
});

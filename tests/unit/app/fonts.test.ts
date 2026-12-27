import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { Locale } from '~/lib/i18n/Locale';
import { firstFonts } from '~/lib/site/firstFonts';

const styles = readFileSync('src/styles/globals.css', 'utf8');
const ADDRESS = /url\('(?<address>\/fonts\/[^']+)'\)/gu;
const addresses = styles
    .matchAll(ADDRESS)
    .map(({ groups }) => groups?.address ?? '')
    .toArray();

describe('the fonts of the site', () => {
    it('are files that exist, in the four weights of the Persian texts', () => {
        expect(addresses).toHaveLength(4);
        for (const address of addresses) {
            expect(existsSync(path.join('public', address)), address).toBe(
                true,
            );
        }
    });

    it('are asked for ahead by the Persian pages alone, by the address of the styles', () => {
        const persian = firstFonts(Locale.Persian);

        expect(persian).toHaveLength(2);
        expect(addresses).toEqual(expect.arrayContaining([...persian]));
        expect(firstFonts(Locale.English)).toEqual([]);
        expect(firstFonts(Locale.Dutch)).toEqual([]);
    });
});

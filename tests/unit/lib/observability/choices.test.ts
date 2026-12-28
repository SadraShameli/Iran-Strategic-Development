import { readdir } from 'node:fs/promises';
import path from 'node:path';

import { expect, it } from 'vitest';

import { DUTCH_WORDS } from '~/lib/i18n/addressWords';
import { LOCALES } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';
import { CHOICES } from '~/lib/observability/choices';
import {
    cleanAddress,
    cleanSpan,
    cleanTypedAddress,
} from '~/lib/observability/scrub';

const APP = path.join(process.cwd(), 'src', 'app');
const ROUTE = /(?:^|\/)(?:page\.tsx|route\.ts)$/u;
const UNSEEN = /\[\.\.\.missing\]|\/missing$/u;

function toldAs(address: string): string | undefined {
    return cleanSpan(
        {
            attributes: {},
            is_segment: true,
            name: CHOICES.routeOf(address) ?? address,
            span_id: 'invented',
            start_timestamp: 1,
            status: 'ok',
            trace_id: 'invented',
        },
        CHOICES,
    ).name;
}

it('knows every page and door of the site, so that a report can name them', async () => {
    const files = await readdir(APP, { recursive: true });
    const places = files
        .filter((file) => ROUTE.test(file) && !file.startsWith('monitoring'))
        .map((file) => `/${path.dirname(file)}`);

    expect(places.length).toBeGreaterThan(20);
    for (const place of [
        ...places,
        ...[...DUTCH_WORDS.values()].map((word) => `/nl/${word}`),
    ]) {
        expect(cleanAddress(place, CHOICES.addressWords)).toBe(place);
    }
});

it('names the folder of every page for its times, in each language', async () => {
    const files = await readdir(APP, { recursive: true });
    const folders = files
        .filter((file) => path.basename(file) === 'page.tsx')
        .map((file) => `/${path.dirname(file)}`.replaceAll(/\/\([^)]+\)/gu, ''))
        .filter((folder) => !UNSEEN.test(folder));

    expect(folders.length).toBeGreaterThan(8);
    for (const folder of folders) {
        const page = folder.replace('/[locale]', '') || '/';
        for (const locale of LOCALES) {
            expect(toldAs(localizedPath(page, locale))).toBe(folder);
        }
    }
});

it.each([
    ['/nl/boek/omid', '/nl/boek/*'],
    ['/nl/book', '/nl/book'],
    ['/omid', '/*'],
    ['/[omid]', '/*'],
])('tells nothing of %s but the words of the site', (address, name) => {
    expect(CHOICES.routeOf(address)).toBeUndefined();
    expect(cleanTypedAddress(address, CHOICES.addressWords)).toBe(name);
});

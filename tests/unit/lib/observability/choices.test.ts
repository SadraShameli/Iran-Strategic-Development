import { readdir } from 'node:fs/promises';
import path from 'node:path';

import { expect, it } from 'vitest';

import { DUTCH_WORDS } from '~/lib/i18n/addressWords';
import { CHOICES } from '~/lib/observability/choices';
import { cleanAddress } from '~/lib/observability/scrub';

const APP = path.join(process.cwd(), 'src', 'app');
const ROUTE = /(?:^|\/)(?:page\.tsx|route\.ts)$/u;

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

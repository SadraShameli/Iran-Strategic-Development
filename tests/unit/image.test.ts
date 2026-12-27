import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

describe('the image of the site', () => {
    let image = '';

    beforeAll(async () => {
        image = await readFile(path.join(process.cwd(), 'Dockerfile'), 'utf8');
    });

    it('is never built for an address nobody chose', () => {
        expect(image).toMatch(/^ARG SITE_ADDRESS$/mu);
        expect(image).toContain('RUN : "${SITE_ADDRESS:?');
    });

    it('downloads the packages of the book again only when its layout changes', () => {
        const [packages, source] = ['--package-cache-path', 'COPY . .'].map(
            (step) => image.indexOf(step),
        );

        expect(image.indexOf('COPY typst ./typst')).toBeLessThan(packages ?? 0);
        expect(packages).toBeLessThan(source ?? 0);
    });

    it('installs its packages without knowing the address', () => {
        expect(image.indexOf('bun install')).toBeLessThan(
            image.indexOf('ARG SITE_ADDRESS'),
        );
    });
});

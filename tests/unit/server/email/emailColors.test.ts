import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { EMAIL_COLORS } from '~/server/email/emailColors';

const LIGHT_THEME = /:root \{([\s\S]*?)\n\}/u;
const CUSTOM_PROPERTY = /--([\w-]+):\s*([^;]+);/gu;

describe('EMAIL_COLORS', () => {
    it('matches the light theme, so emails follow the colours of the site', async () => {
        const css = await readFile('src/styles/globals.css', 'utf8');
        const tokens = Object.fromEntries(
            (LIGHT_THEME.exec(css)?.[1] ?? '')
                .matchAll(CUSTOM_PROPERTY)
                .map(([, name = '', value = '']) => [name, value]),
        );

        expect(tokens).toMatchObject(EMAIL_COLORS);
    });
});

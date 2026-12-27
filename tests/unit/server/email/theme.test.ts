import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { theme } from '~/server/email/theme';

const THEMES = {
    day: /:root \{([\s\S]*?)\n\}/u,
    night: /\.dark \{([\s\S]*?)\n\}/u,
} as const;
const TOKENS = {
    action: ['primary', 'primary'],
    card: ['background', 'card'],
    ink: ['foreground', 'foreground'],
    line: ['border', 'border'],
    link: ['signal', 'strike'],
    'on-action': ['primary-foreground', 'primary-foreground'],
    page: ['muted', 'background'],
    quiet: ['muted-foreground', 'muted-foreground'],
} as const satisfies Record<
    keyof typeof theme.colors,
    readonly [day: string, night: string]
>;

const css = await readFile('src/styles/globals.css', 'utf8');

function colorOf(look: keyof typeof THEMES, token: string): string {
    const [, block = ''] = THEMES[look].exec(css) ?? [];
    const [, value = 'missing'] =
        new RegExp(`--${token}:\\s*([^;]+);`, 'u').exec(block) ?? [];
    return value;
}

describe('the colours of the mail', () => {
    it('are those of the site, by day and by night', () => {
        expect(theme.colors).toEqual(
            Object.fromEntries(
                Object.entries(TOKENS).map(([name, [day, night]]) => [
                    name,
                    {
                        day: colorOf('day', day),
                        night: colorOf('night', night),
                    },
                ]),
            ),
        );
    });
});

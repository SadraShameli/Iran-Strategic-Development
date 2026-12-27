import { describe, expect, it, vi } from 'vitest';

const asked = vi.hoisted(() => ({
    fonts: [] as { preload?: boolean; variable?: string }[],
}));

function font(options: { preload?: boolean; variable?: string }) {
    asked.fonts.push(options);
    return { variable: options.variable };
}

vi.mock('next/font/google', () => ({ Geist: font }));
vi.mock('next/font/local', () => ({ default: font }));

describe('the fonts of the site', () => {
    it('are only fetched by a page that shows them, since a preload cannot depend on the language', async () => {
        await import('~/app/fonts');

        expect(
            asked.fonts.map(({ preload, variable }) => [variable, preload]),
        ).toEqual([
            ['--font-geist-sans', false],
            ['--font-vazirmatn', false],
        ]);
    });
});

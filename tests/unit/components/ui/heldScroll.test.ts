import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const UI = path.join(process.cwd(), 'src', 'components', 'ui');
const SCROLLS = /overflow-y-auto(?<rest>[^']*)/gu;

describe('what opens over a page', () => {
    it.each([
        'alert-dialog',
        'command',
        'dialog',
        'dropdown-menu',
        'popover',
        'select',
        'sheet',
    ])('keeps scrolling inside itself: %s', async (name) => {
        const code = await readFile(path.join(UI, `${name}.tsx`), 'utf8');
        const scrollers = code
            .matchAll(SCROLLS)
            .map(({ groups }) => groups?.rest ?? '')
            .toArray();

        expect(scrollers.length).toBeGreaterThan(0);
        for (const classes of scrollers) {
            expect(classes).toContain('overscroll-contain');
        }
    });
});

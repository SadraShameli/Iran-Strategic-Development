import { describe, expect, it } from 'vitest';

import {
    DEFAULT_SIDEBAR_WIDTH,
    MAX_SIDEBAR_WIDTH,
    MIN_SIDEBAR_WIDTH,
    parseSidebarWidth,
} from '~/components/dashboard/sidebarWidth';

describe('parseSidebarWidth', () => {
    it('uses the stored width', () => {
        expect(parseSidebarWidth('400')).toBe(400);
    });

    it('keeps the width within the limits', () => {
        expect(parseSidebarWidth('10')).toBe(MIN_SIDEBAR_WIDTH);
        expect(parseSidebarWidth('9999')).toBe(MAX_SIDEBAR_WIDTH);
    });

    it('falls back to the default for a missing or broken value', () => {
        expect(parseSidebarWidth(undefined)).toBe(DEFAULT_SIDEBAR_WIDTH);
        expect(parseSidebarWidth('wide')).toBe(DEFAULT_SIDEBAR_WIDTH);
    });
});

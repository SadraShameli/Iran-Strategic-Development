import type { Page } from '@playwright/test';
import { STALE_REFERENCE } from '~tests/stubs/sampleBook';

import { Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';

import { expect, VISIBLE_STAGE } from './support';

export interface Kind {
    readonly name: string;
    readonly path: string;
    readonly shown: string;
}

export const PUBLIC_KINDS: readonly Kind[] = [
    { name: 'the front page', path: '/', shown: '[data-story="plan"]' },
    { name: 'the contact page', path: '/contact', shown: 'main form' },
    { name: 'the privacy page', path: '/privacy', shown: 'main h2' },
    { name: 'the login', path: '/login', shown: 'input[name="password"]' },
    { name: 'a missing page', path: '/nothing-here', shown: 'main h1' },
];
export const PRIVATE_KINDS: readonly Kind[] = [
    {
        name: 'the overview',
        path: '/dashboard',
        shown: '#chapters tbody tr[data-planned]',
    },
    {
        name: 'the book',
        path: '/book?page=3',
        shown: `${VISIBLE_STAGE} .page canvas`,
    },
    { name: 'the list of texts', path: '/edit', shown: '[cmdk-item]' },
    {
        name: 'the search with results',
        path: `/search?q=${encodeURIComponent('خاک')}`,
        shown: '[role="option"] mark',
    },
    {
        name: 'the research archive',
        path: '/research',
        shown: 'main a[href*="doc="]',
    },
    {
        name: 'a research document',
        path: '/research?doc=countries/netherlands',
        shown: '[data-slot="research-scroll"] p',
    },
    {
        name: 'a missing page of the workspace',
        path: '/book/nowhere',
        shown: 'main a[href]',
    },
];
export const OPEN_TEXT: Kind = {
    name: 'the editor with an open text',
    path: `/edit?${new URLSearchParams({ file: STALE_REFERENCE.file }).toString()}`,
    shown: '.cm-content .cm-line',
};

export async function openKind(
    page: Page,
    { path, shown }: Kind,
    locale = Locale.Persian,
): Promise<void> {
    await page.goto(localizedPath(path, locale));
    await expect(page.locator(shown).first()).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('main .appear-late')).toHaveCount(0);
}

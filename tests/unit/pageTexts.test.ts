import { beforeAll, describe, expect, it } from 'vitest';

import { englishMessages } from '~/lib/i18n/messages/en';
import {
    FRAME_TEXTS,
    PAGE_TEXTS,
    pickTexts,
    SITE_TEXTS,
} from '~/lib/i18n/textGroups';

import {
    readSourceModules,
    sourceFileOf,
    type SourceModules,
} from './sourceModules';

const DASHBOARD = 'app/[locale]/(dashboard)';
const FRAME = ['layout', 'error', 'not-found'].map(
    (name) => `${DASHBOARD}/${name}.tsx`,
);
const FRONT = 'app/[locale]/(front)';
const READS = /\buseTranslations\(/gu;
const NAMED =
    /\buseTranslations\(\s*(?:\w+\s*===\s*null\s*\?\s*)?'(?<group>\w+)/gu;
const DOTTED = /['`](?<section>\w+)\.[\w$]/gu;
const NOT_DRAWN = /^(?:lib\/i18n\/messages|server)\//u;

function groupsOf(parts: readonly string[]): string[] {
    return [...new Set(parts.map((part) => part.split('.', 1)[0] ?? ''))];
}

describe('the texts that go to the browser', () => {
    let all: SourceModules = new Map();

    beforeAll(async () => {
        all = await readSourceModules();
    });

    function filesBehind(...starts: readonly string[]): string[] {
        const seen = new Set(starts);
        for (const file of seen) {
            const { loads = [], loadsLater = [] } = all.get(file) ?? {};
            for (const name of [...loads, ...loadsLater]) {
                const next = sourceFileOf(all, file, name);
                if (next !== undefined && !NOT_DRAWN.test(next)) seen.add(next);
            }
        }
        return [...seen];
    }

    function groupsRead(...starts: readonly string[]): string[] {
        const groups = filesBehind(...starts).flatMap((file) => {
            const { code = '' } = all.get(file) ?? {};
            const named = code
                .matchAll(NAMED)
                .map((match) => match.groups?.group ?? '')
                .toArray();
            const asked = code.matchAll(READS).toArray();
            if (named.length !== asked.length) {
                throw new Error(`${file} reads a text in a way unknown here`);
            }
            return named;
        });
        return [...new Set(groups)].toSorted();
    }

    function editorPartsRead(...starts: readonly string[]): string[] {
        const parts = new Set(Object.keys(englishMessages.editor));
        const read = filesBehind(...starts).flatMap((file) => {
            const { code = '' } = all.get(file) ?? {};
            return [
                ...code
                    .matchAll(/useTranslations\(\s*'editor\.(?<part>\w+)/gu)
                    .map((match) => match.groups?.part ?? ''),
                ...(code.includes("'editor'")
                    ? code
                          .matchAll(DOTTED)
                          .map((match) => match.groups?.section ?? '')
                    : []),
            ];
        });
        return [...new Set(read)].filter((part) => parts.has(part)).toSorted();
    }

    it('are, for the frame of the workspace, those that it reads', () => {
        expect(groupsRead(...FRAME)).toEqual(groupsOf(FRAME_TEXTS));
    });

    it.each(['book', 'dashboard', 'edit', 'research', 'search'])(
        'are, for the page %s, those that it reads beside the frame',
        (page) => {
            const view = `${DASHBOARD}/${page}/(view)`;
            const frame = new Set(groupsOf(FRAME_TEXTS));
            const read = groupsRead(
                `${view}/page.tsx`,
                `${view}/loading.tsx`,
            ).filter((group) => !frame.has(group));
            const given = new Map<string, readonly string[]>(
                Object.entries(PAGE_TEXTS),
            );

            expect(read).toEqual(
                (given.get(page) ?? []).filter((group) => !frame.has(group)),
            );
        },
    );

    it('are only the parts of the editor that change the order of the book, outside the editor', () => {
        const given = Object.keys(
            pickTexts(englishMessages, FRAME_TEXTS).editor ?? {},
        );
        const views = ['book', 'dashboard', 'research', 'search'].flatMap(
            (page) => [
                `${DASHBOARD}/${page}/(view)/page.tsx`,
                `${DASHBOARD}/${page}/(view)/loading.tsx`,
            ],
        );

        expect(editorPartsRead(...FRAME, ...views)).toEqual(given);
    });

    it('are, on every page of the site, what its frame reads', () => {
        const { common, front } = pickTexts(englishMessages, SITE_TEXTS);

        expect(common).toBe(englishMessages.common);
        expect(front).toEqual({
            closing: englishMessages.front.closing,
            nav: englishMessages.front.nav,
        });
    });

    it.each([
        ['front', 'page.tsx', []],
        ['contact', 'contact/page.tsx', ['front']],
        ['login', 'login/page.tsx', ['front']],
    ])(
        'are, for the public page %s, those that it reads beside the site',
        (page, file, inHeaderAndFooter) => {
            const given = new Map<string, readonly string[]>(
                Object.entries(PAGE_TEXTS),
            );

            expect(groupsRead(`${FRONT}/${file}`)).toEqual(
                [
                    'access',
                    'common',
                    ...inHeaderAndFooter,
                    ...(given.get(page) ?? []),
                ].toSorted(),
            );
        },
    );
});

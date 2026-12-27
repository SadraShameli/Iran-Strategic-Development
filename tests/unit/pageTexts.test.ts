import { beforeAll, describe, expect, it } from 'vitest';

import { FRAME_TEXTS, PAGE_TEXTS } from '~/lib/i18n/textGroups';

import {
    readSourceModules,
    sourceFileOf,
    type SourceModules,
} from './sourceModules';

const DASHBOARD = 'app/[locale]/(dashboard)';
const FRONT = 'app/[locale]/(front)';
const READS = /\buseTranslations\(/gu;
const NAMED =
    /\buseTranslations\(\s*(?:\w+\s*===\s*null\s*\?\s*)?'(?<group>\w+)/gu;
const NOT_DRAWN = /^(?:lib\/i18n\/messages|server)\//u;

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

    it('are, for the frame of the workspace, those that it reads', () => {
        expect(
            groupsRead(
                `${DASHBOARD}/layout.tsx`,
                `${DASHBOARD}/error.tsx`,
                `${DASHBOARD}/not-found.tsx`,
            ),
        ).toEqual([...FRAME_TEXTS]);
    });

    it.each(['book', 'dashboard', 'edit', 'research', 'search'])(
        'are, for the page %s, those that it reads beside the frame',
        (page) => {
            const view = `${DASHBOARD}/${page}/(view)`;
            const frame = new Set<string>(FRAME_TEXTS);
            const read = groupsRead(
                `${view}/page.tsx`,
                `${view}/loading.tsx`,
            ).filter((group) => !frame.has(group));
            const given = new Map<string, readonly string[]>(
                Object.entries(PAGE_TEXTS),
            );

            expect(read).toEqual([...(given.get(page) ?? [])]);
        },
    );

    it('are four groups on the public pages', () => {
        expect(
            groupsRead(
                `${FRONT}/page.tsx`,
                `${FRONT}/contact/page.tsx`,
                `${FRONT}/login/page.tsx`,
            ),
        ).toEqual(['access', 'common', 'contact', 'front']);
    });
});

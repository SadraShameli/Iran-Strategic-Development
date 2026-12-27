import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { englishMessages } from '~/lib/i18n/messages/en';

const SOURCE = path.join(process.cwd(), 'src');
const MESSAGES = path.join('lib', 'i18n', 'messages');
const CODE = /\.tsx?$/u;
const PUBLIC_CODE =
    /^(?:app\/\[locale\]\/\(front\)|components\/(?:contact|front))\//u;
const LITERAL = /['"`](?<text>[\w.]+)['"`]/gu;
const TEMPLATE = /`(?<text>(?:\w|\$\{[^}]*\})+\.(?:[\w.]|\$\{[^}]*\})+)`/gu;
const PLACEHOLDER = /\$\{[^}]*\}/gu;
const READS_MESSAGES =
    /MessageKey<|PlaceLanguage|Translations\(|Translator<|textIn\(/u;

const NAMED_BY_A_VALUE = [
    'common.theme.dark',
    'common.theme.light',
    'common.theme.system',
    'contact.form.failed',
    'contact.form.tooMany',
    'contact.form.unavailable',
];

interface Catalog {
    readonly groups: ReadonlySet<string>;
    readonly keys: readonly string[];
}

function catalogOf(source: object, prefix = ''): Catalog {
    const groups = new Set<string>();
    const keys: string[] = [];
    for (const [name, value] of Object.entries(source) as [string, unknown][]) {
        const key = `${prefix}${name}`;
        if (typeof value !== 'object' || value === null) {
            keys.push(key);
            continue;
        }
        const inside = catalogOf(value, `${key}.`);
        groups.add(key);
        for (const group of inside.groups) groups.add(group);
        keys.push(...inside.keys);
    }
    return { groups, keys };
}

function keysNamedIn(code: string, { groups, keys }: Catalog): string[] {
    if (!READS_MESSAGES.test(code)) return [];
    const literals = new Set(textsOf(code, LITERAL));
    const patterns = textsOf(code, TEMPLATE).map(patternOf);
    const namespaces = [...groups].filter(
        (group) =>
            literals.has(group) ||
            (group === 'checks' && code.includes('PlaceLanguage')),
    );
    return namespaces.flatMap((namespace) =>
        keys.filter((key) => {
            if (!key.startsWith(`${namespace}.`)) return false;
            const name = key.slice(namespace.length + 1);
            return (
                literals.has(name) ||
                patterns.some((pattern) => pattern.test(name))
            );
        }),
    );
}

function patternOf(template: string): RegExp {
    const parts = template
        .split(PLACEHOLDER)
        .map((part) => part.replaceAll('.', String.raw`\.`));
    return new RegExp(`^${parts.join(String.raw`\w+`)}$`, 'u');
}

async function sources(
    isWanted: (file: string) => boolean = () => true,
): Promise<string[]> {
    const files = await readdir(SOURCE, { recursive: true });
    return Promise.all(
        files
            .filter((file) => CODE.test(file) && !file.startsWith(MESSAGES))
            .filter((file) => isWanted(file))
            .map((file) => readFile(path.join(SOURCE, file), 'utf8')),
    );
}

function textsOf(code: string, pattern: RegExp): string[] {
    return code
        .matchAll(pattern)
        .map(({ groups }) => groups?.text ?? '')
        .toArray();
}

describe('the texts of the site', () => {
    it('are all read somewhere', async () => {
        const catalog = catalogOf(englishMessages);
        const codes = await sources();
        const named = new Set(
            codes.flatMap((code) => keysNamedIn(code, catalog)),
        );

        expect(catalog.keys.filter((key) => !named.has(key))).toEqual(
            NAMED_BY_A_VALUE,
        );
    });

    it('leave the front pages out of the workspace, which does not get them', async () => {
        const codes = await sources((file) => !PUBLIC_CODE.test(file));
        const readers = codes.filter((code) =>
            /Translations\((?:\)|'(?:contact|front)[.'])/u.test(code),
        );

        expect(codes.length).toBeGreaterThan(100);
        expect(readers).toEqual([]);
    });
});

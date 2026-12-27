import { expect, it } from 'vitest';

import {
    readSourceModules,
    sourceFileOf,
    type SourceModules,
} from './sourceModules';

const BROWSER_ONLY = /^\s*'use client'/u;
const NAMED_IMPORT =
    /^import\s+\{(?<names>[^}]*)\}\s+from\s+'(?<from>[^']+)'/gmu;

function namesOf(list: string): string[] {
    return list
        .split(',')
        .map((name) => name.trim())
        .filter((name) => name !== '' && !name.startsWith('type '))
        .map((name) => name.split(' as ').at(-1) ?? name);
}

function serverFilesOf(all: SourceModules): Set<string> {
    const found = new Set<string>();
    const waiting = [...all.keys()].filter((file) => file.startsWith('app/'));
    for (const file of waiting) {
        const source = all.get(file);
        if (!source || found.has(file) || BROWSER_ONLY.test(source.code)) {
            continue;
        }
        found.add(file);
        for (const name of source.loads) {
            const next = sourceFileOf(all, file, name);
            if (next !== undefined) waiting.push(next);
        }
    }
    return found;
}

it('reads no value on the server from a file that only the browser runs', async () => {
    const all = await readSourceModules();
    const misread = [...serverFilesOf(all)].flatMap((file) => {
        const code = all.get(file)?.code ?? '';
        return code
            .matchAll(NAMED_IMPORT)
            .filter(({ groups }) => {
                const from = sourceFileOf(all, file, groups?.from ?? '');
                const source = from === undefined ? undefined : all.get(from);
                return BROWSER_ONLY.test(source?.code ?? '');
            })
            .flatMap(({ groups }) => namesOf(groups?.names ?? ''))
            .filter((name) =>
                new RegExp(String.raw`\b${name}[.(\[]`, 'u').test(code),
            )
            .map((name) => `${file}: ${name}`)
            .toArray();
    });

    expect(misread).toEqual([]);
});

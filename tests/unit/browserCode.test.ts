import { describe, expect, it } from 'vitest';

import {
    readSourceModules,
    sourceFileOf,
    type SourceModules,
} from './sourceModules';

const FOR_THE_BROWSER = /^\s*'use client'/u;
const KEPT_ON_THE_SERVER = /^(?:better-auth|yaml|zod)(?:\/|$)/u;

function waysToServerCode(all: SourceModules): string[] {
    const waiting = [...all]
        .filter(([, { code }]) => FOR_THE_BROWSER.test(code))
        .map(([file]) => ({ file, way: file }));
    const seen = new Set(waiting.map(({ file }) => file));
    const found: string[] = [];
    for (let next = waiting.pop(); next; next = waiting.pop()) {
        const { file, way } = next;
        const loads = all.get(file)?.loads ?? [];
        for (const name of loads) {
            if (KEPT_ON_THE_SERVER.test(name)) found.push(`${way} > ${name}`);
            const loaded = sourceFileOf(all, file, name);
            if (loaded === undefined || seen.has(loaded)) continue;
            seen.add(loaded);
            waiting.push({ file: loaded, way: `${way} > ${loaded}` });
        }
    }
    return found;
}

describe('the code every page loads in the browser', () => {
    it('leaves the large checkers and the login library on the server', async () => {
        const all = await readSourceModules();

        expect(all.size).toBeGreaterThan(400);
        expect(waysToServerCode(all)).toEqual([]);
    });
});

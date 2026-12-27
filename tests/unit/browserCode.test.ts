import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE = path.join(process.cwd(), 'src');
const CODE = /\.(?:js|tsx?)$/u;
const FOR_THE_BROWSER = /^\s*'use client'/u;
const LOADED =
    /^(?:export|import)\s+(?!type\b)(?:[^;'"]*?\sfrom\s+)?'(?<name>[^']+)'/gmu;
const ENDINGS = ['', '.ts', '.tsx', '.js', '/index.ts'];
const KEPT_ON_THE_SERVER = /^(?:better-auth|yaml|zod)(?:\/|$)/u;

interface Module {
    readonly code: string;
    readonly loads: readonly string[];
}

async function modules(): Promise<ReadonlyMap<string, Module>> {
    const files = await readdir(SOURCE, { recursive: true });
    return new Map(
        await Promise.all(
            files
                .filter((file) => CODE.test(file))
                .map(async (file) => {
                    const code = await readFile(
                        path.join(SOURCE, file),
                        'utf8',
                    );
                    const loads = code
                        .matchAll(LOADED)
                        .map(({ groups }) => groups?.name ?? '')
                        .toArray();
                    return [file, { code, loads }] as const;
                }),
        ),
    );
}

function waysToServerCode(all: ReadonlyMap<string, Module>): string[] {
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
            const local = name.startsWith('~/')
                ? name.slice(2)
                : path.join(path.dirname(file), name);
            const loaded = ENDINGS.map((ending) => `${local}${ending}`).find(
                (candidate) => all.has(candidate) && !seen.has(candidate),
            );
            if (loaded === undefined) continue;
            seen.add(loaded);
            waiting.push({ file: loaded, way: `${way} > ${loaded}` });
        }
    }
    return found;
}

describe('the code every page loads in the browser', () => {
    it('leaves the large checkers and the login library on the server', async () => {
        const all = await modules();

        expect(all.size).toBeGreaterThan(400);
        expect(waysToServerCode(all)).toEqual([]);
    });
});

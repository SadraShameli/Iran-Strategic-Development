import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const SOURCE = path.join(process.cwd(), 'src');
const CODE = /\.(?:js|tsx?)$/u;
const AT_ONCE =
    /^(?:export|import)\s+(?!type\b)(?:[^;'"]*?\sfrom\s+)?'(?<name>[^']+)'/gmu;
const LATER = /\bimport\(\s*'(?<name>[^']+)'/gu;
const ENDINGS = ['', '.ts', '.tsx', '.js', '/index.ts'];

export interface SourceModule {
    readonly code: string;
    readonly loads: readonly string[];
    readonly loadsLater: readonly string[];
}

export type SourceModules = ReadonlyMap<string, SourceModule>;

export async function readSourceModules(): Promise<SourceModules> {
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
                    return [
                        file,
                        {
                            code,
                            loads: namesIn(code, AT_ONCE),
                            loadsLater: namesIn(code, LATER),
                        },
                    ] as const;
                }),
        ),
    );
}

export function sourceFileOf(
    all: SourceModules,
    from: string,
    name: string,
): string | undefined {
    const local = name.startsWith('~/')
        ? name.slice(2)
        : path.join(path.dirname(from), name);
    return ENDINGS.map((ending) => `${local}${ending}`).find((candidate) =>
        all.has(candidate),
    );
}

function namesIn(code: string, pattern: RegExp): string[] {
    return code
        .matchAll(pattern)
        .map(({ groups }) => groups?.name ?? '')
        .toArray();
}

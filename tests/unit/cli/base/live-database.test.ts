import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { afterAll, beforeAll, expect, it } from 'vitest';

const run = promisify(execFile);
const SOURCE = path.join(process.cwd(), 'src/cli/base/live-database.ts');
let folder = '';

beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'live-database-'));
    await writeFile(
        path.join(folder, 'ask.ts'),
        `import { isOnServer } from ${JSON.stringify(SOURCE)};\nconsole.log(isOnServer());\n`,
    );
});

afterAll(async () => {
    await rm(folder, { force: true, recursive: true });
});

it.each([['as it is'], ['made small', '--minify']])(
    'a built program (%s) asks where it runs, not where it was built',
    async (name, ...flags) => {
        const program = path.join(folder, `${name}.js`);
        await run('bun', [
            'build',
            '--target=bun',
            ...flags,
            `--outfile=${program}`,
            path.join(folder, 'ask.ts'),
        ]);
        const answerIn = async (NODE_ENV: 'development' | 'production') => {
            const { stdout } = await run('bun', [program], {
                env: { ...process.env, NODE_ENV },
            });
            return stdout.trim();
        };

        await expect(answerIn('development')).resolves.toBe('false');
        await expect(answerIn('production')).resolves.toBe('true');
    },
);

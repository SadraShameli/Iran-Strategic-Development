import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

const SOURCE = path.join(process.cwd(), 'tests/stubs/ThrowawayPostgres.ts');
const RUN = `
    const { ThrowawayPostgres } = await import(${JSON.stringify(SOURCE)});
    const { name } = await ThrowawayPostgres.start();
    console.log(name);
    setInterval(() => undefined, 1000);
`;

describe.skipIf(!(await ThrowawayPostgres.isAvailable()))(
    'a database for one run (needs Docker)',
    () => {
        it('ends with its run, also when that is stopped by force', async () => {
            const tests = spawn('bun', ['--eval', RUN], {
                stdio: ['ignore', 'pipe', 'inherit'],
            });
            const [said] = (await once(tests.stdout, 'data')) as [Buffer];
            const name = said.toString().trim();
            await expect(ThrowawayPostgres.isRunning(name)).resolves.toBe(true);

            tests.kill('SIGKILL');

            await expect
                .poll(() => ThrowawayPostgres.isRunning(name), {
                    timeout: 20_000,
                })
                .toBe(false);
        });

        it('is gone once it is stopped', async () => {
            const database = await ThrowawayPostgres.start();

            await database.stop();

            await expect(
                ThrowawayPostgres.isRunning(database.name),
            ).resolves.toBe(false);
        });
    },
);

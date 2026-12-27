import { execFile } from 'node:child_process';
import { cp } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

const LOG_BYTES = 16 * 1024 * 1024;

const output = process.env.NEXT_DIST_DIR ?? '.next';
const standalone = path.join(output, 'standalone');

await Promise.all([
    cp(path.join(output, 'static'), path.join(standalone, output, 'static'), {
        recursive: true,
    }),
    cp('public', path.join(standalone, 'public'), { recursive: true }),
]);

const { stderr, stdout } = await run(
    'bun',
    [
        'compile',
        './server.js',
        `${output}/server/**/*.js`,
        '--asset',
        output,
        '--asset',
        'public',
        '--outfile',
        path.resolve(output, 'site'),
    ],
    { cwd: standalone, maxBuffer: LOG_BYTES },
);
console.log(stdout, stderr);

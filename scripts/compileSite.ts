import { build, Glob } from 'bun';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { isReadByServer } from './siteFiles';

const output = process.env.NEXT_DIST_DIR ?? '.next';
const project = process.cwd();
const standalone = path.join(output, 'standalone');
const staging = await mkdtemp(path.join(project, output, 'aot-'));

async function filesIn(pattern: string): Promise<string[]> {
    return Array.fromAsync(new Glob(pattern).scan({ cwd: staging, dot: true }));
}

async function stage(source: string, destination = source): Promise<void> {
    await cp(path.join(project, source), path.join(staging, destination), {
        recursive: true,
        verbatimSymlinks: true,
    });
}

try {
    await stage(path.join(standalone, output), output);
    await Promise.all([
        stage(path.join(standalone, 'node_modules'), 'node_modules'),
        stage(path.join(standalone, 'server.js'), 'server.js'),
        stage(path.join(output, 'static')),
        stage('public'),
        stage('scripts/prepareRuntime.ts', 'prepareRuntime.ts'),
        writeFile(
            path.join(staging, 'launch.mjs'),
            "import './prepareRuntime.ts';\nimport './server.js';\n",
        ),
    ]);
    const [chunks, files] = await Promise.all([
        filesIn(`${output}/server/**/*.js`),
        filesIn(`${output}/**/*`),
    ]);
    process.chdir(staging);
    const { logs } = await build({
        compile: {
            aot: true,
            assets: [
                ...files.filter((file) => isReadByServer(file, output)),
                'public',
            ],
            outfile: path.join(project, output, 'site'),
        },
        entrypoints: ['./launch.mjs', ...chunks],
        root: staging,
        target: 'bun',
    });
    for (const log of logs) console.warn(log);
} finally {
    process.chdir(project);
    await rm(staging, { recursive: true });
}

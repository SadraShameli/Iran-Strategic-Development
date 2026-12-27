import { cp, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { build, type BunPlugin, Glob } from 'bun';

import { isReadByServer } from './site-files';

const COPIED = {
    preserveTimestamps: true,
    recursive: true,
    verbatimSymlinks: true,
} as const;
const BUILD_WORKERS = /"cpus":\s*\d+,/u;
const NOTE_KIND = /^TS\d+/u;

export interface SiteProgram {
    readonly assets?: readonly string[];
    readonly copied?: readonly string[];
    readonly entrypoints?: readonly string[];
    readonly external?: readonly string[];
    readonly launch: readonly string[];
    readonly leftOut?: readonly string[];
    readonly output?: string;
    readonly plugins?: readonly BunPlugin[];
    readonly readsDotenv?: boolean;
    readonly startsWith?: string;
    readonly target?: string;
    readonly tsconfig?: string;
    readonly workspace?: string;
}

export async function compileProgram({
    assets = [],
    copied = [],
    entrypoints = [],
    external = [],
    launch,
    leftOut = [],
    output = '.next',
    plugins = [],
    readsDotenv = false,
    startsWith,
    target,
    tsconfig,
    workspace = process.cwd(),
}: SiteProgram): Promise<void> {
    const app = process.cwd();
    const folder = path.relative(workspace, app);
    const built = path.join(app, output);
    const staging = await mkdtemp(path.join(built, 'aot-'));
    const site = path.join(staging, folder);

    const stage = async (source: string): Promise<void> => {
        const destination = path.join(staging, source);
        await rm(destination, { force: true, recursive: true });
        await cp(path.join(workspace, source), destination, COPIED);
    };

    try {
        const standalone = path.join(built, 'standalone');
        await dropSettings(standalone);
        await cp(standalone, staging, COPIED);
        const own = [path.join(output, 'static'), ...assets, ...launch];
        await Promise.all([
            ...own.map((source) => stage(path.join(folder, source))),
            ...copied.map((source) => stage(source)),
        ]);
        const hasPublic = await isFolder(path.join(app, 'public'));
        if (hasPublic) await stage(path.join(folder, 'public'));
        process.chdir(site);
        await forgetBuildWorkers([
            'server.js',
            `${output}/required-server-files.json`,
        ]);
        const started = [startsWith, ...launch, 'server.js'].filter(
            (name) => name !== undefined,
        );
        await writeFile(
            'launch.mjs',
            started.map((name) => `import './${name}';\n`).join(''),
        );
        const [pages, files, open] = await Promise.all([
            filesIn(`${output}/server/**/*.js`),
            filesIn(`${output}/**/*`),
            hasPublic ? filesIn('public/**/*') : [],
        ]);
        const isTaken = (file: string): boolean =>
            !leftOut.some((left) => file.startsWith(`${left}/`));
        const { logs } = await build({
            compile: {
                aot: true,
                assets: [
                    ...files.filter((file) => isReadByServer(file, output)),
                    ...assets,
                    ...open.filter((file) => isTaken(file)),
                ],
                autoloadDotenv: readsDotenv,
                outfile: target ?? path.join(built, 'site'),
            },
            entrypoints: ['./launch.mjs', ...entrypoints, ...pages],
            external: [...external],
            plugins: [...plugins, librariesOnDisk(staging, workspace)],
            root: site,
            target: 'bun',
            ...(tsconfig === undefined ? {} : { tsconfig }),
        });
        console.log(summaryOf(logs.map(({ message }) => message)));
    } finally {
        process.chdir(app);
        await rm(staging, { recursive: true });
    }
}

async function dropSettings(folder: string): Promise<void> {
    const settings = new Glob('**/.env*').scan({
        absolute: true,
        cwd: folder,
        dot: true,
    });
    for await (const file of settings) await rm(file);
}

async function filesIn(pattern: string): Promise<string[]> {
    return Array.fromAsync(new Glob(pattern).scan({ dot: true }));
}

async function forgetBuildWorkers(files: readonly string[]): Promise<void> {
    await Promise.all(
        files.map(async (file) => {
            const text = await readFile(file, 'utf8');
            if (!BUILD_WORKERS.test(text)) {
                throw new Error(
                    `Next.js writes ${file} in another way; look at compile-program.ts`,
                );
            }
            await writeFile(file, text.replace(BUILD_WORKERS, ''));
        }),
    );
}

async function isFolder(folder: string): Promise<boolean> {
    try {
        return (await stat(folder)).isDirectory();
    } catch {
        return false;
    }
}

function librariesOnDisk(staging: string, workspace: string): BunPlugin {
    return {
        name: 'libraries-on-disk',
        setup(builder) {
            builder.onResolve(
                { filter: /^[./].*\.node$/u },
                ({ importer, path: name }) => ({
                    external: true,
                    path: path
                        .resolve(path.dirname(importer), name)
                        .replace(staging, () => workspace),
                }),
            );
        },
    };
}

function summaryOf(notes: readonly string[]): string {
    const kinds = Object.groupBy(
        notes,
        (note) => NOTE_KIND.exec(note)?.[0] ?? note,
    );
    const counts = Object.entries(kinds)
        .map(([kind, found = []]) => `${kind} (${String(found.length)})`)
        .toSorted((first, second) => first.localeCompare(second));
    return `Compiled with ${String(notes.length)} notes: ${counts.join(', ')}`;
}

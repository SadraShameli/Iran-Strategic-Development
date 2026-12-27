import { cp, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { build, type BunPlugin, Glob } from 'bun';

import { isReadByServer } from './site-files';

const COPIED = { recursive: true, verbatimSymlinks: true } as const;

export interface SiteProgram {
    readonly assets?: readonly string[];
    readonly copied?: readonly string[];
    readonly entrypoints?: readonly string[];
    readonly external?: readonly string[];
    readonly launch: readonly string[];
    readonly output?: string;
    readonly plugins?: readonly BunPlugin[];
    readonly readsDotenv?: boolean;
    readonly startsWith?: string;
    readonly tsconfig?: string;
    readonly workspace?: string;
}

export async function compileProgram({
    assets = [],
    copied = [],
    entrypoints = [],
    external = [],
    launch,
    output = '.next',
    plugins = [],
    readsDotenv = false,
    startsWith,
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
        await cp(path.join(built, 'standalone'), staging, COPIED);
        const own = [path.join(output, 'static'), ...assets, ...launch];
        await Promise.all([
            ...own.map((source) => stage(path.join(folder, source))),
            ...copied.map((source) => stage(source)),
        ]);
        const hasPublic = await isFolder(path.join(app, 'public'));
        if (hasPublic) await stage(path.join(folder, 'public'));
        process.chdir(site);
        const started = [startsWith, ...launch, 'server.js'].filter(
            (name) => name !== undefined,
        );
        await writeFile(
            'launch.mjs',
            started.map((name) => `import './${name}';\n`).join(''),
        );
        const [pages, files] = await Promise.all([
            filesIn(`${output}/server/**/*.js`),
            filesIn(`${output}/**/*`),
        ]);
        const { logs } = await build({
            compile: {
                aot: true,
                assets: [
                    ...files.filter((file) => isReadByServer(file, output)),
                    ...assets,
                    ...(hasPublic ? ['public'] : []),
                ],
                autoloadDotenv: readsDotenv,
                outfile: path.join(built, 'site'),
            },
            entrypoints: ['./launch.mjs', ...entrypoints, ...pages],
            external: [...external],
            plugins: [...plugins, librariesOnDisk(staging, workspace)],
            root: site,
            target: 'bun',
            ...(tsconfig === undefined ? {} : { tsconfig }),
        });
        for (const log of logs) console.warn(log);
    } finally {
        process.chdir(app);
        await rm(staging, { recursive: true });
    }
}

async function filesIn(pattern: string): Promise<string[]> {
    return Array.fromAsync(new Glob(pattern).scan({ dot: true }));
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

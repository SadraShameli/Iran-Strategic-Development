import { isCancel, multiselect } from '@clack/prompts';
import { type CommandDef, defineCommand } from 'citty';

import { attempt } from './attempt';
import { startSpinner } from './spinner';
import { ui } from './ui';

export interface Seed {
    readonly isForLive?: boolean;
    readonly name: string;
    readonly run: () => Promise<void>;
}

export interface SeedSource {
    readonly close: () => Promise<void>;
    readonly databaseUrl: () => string;
    readonly isLive: () => Promise<boolean>;
    readonly load: () => Promise<readonly Seed[]>;
}

const OWN_COMPUTER: ReadonlySet<string> = new Set([
    '[::1]',
    '127.0.0.1',
    'localhost',
]);

export function seedGroup({
    close,
    databaseUrl,
    isLive,
    load,
}: SeedSource): CommandDef {
    const list = defineCommand({
        meta: { description: 'Show every seed', name: 'list' },
        run: () =>
            attempt(async () => {
                for (const { isForLive, name } of await load()) {
                    ui.note(isForLive === true ? `${name} (also live)` : name);
                }
            }),
    });
    const run = defineCommand({
        args: {
            all: {
                description: 'Run every seed without asking',
                type: 'boolean',
            },
            live: {
                description:
                    'Work on the database of the live site, only with seeds that are meant for it',
                type: 'boolean',
            },
            names: {
                description:
                    'Seeds or groups, such as "iot" or "iot:sensor"; without a name you choose from the list',
                required: false,
                type: 'positional',
                valueHint: 'names...',
            },
        },
        meta: {
            description: 'Fill the database with sample data',
            name: 'run',
        },
        run: ({ args }) =>
            attempt(async () => {
                const host = hostOf(new URL(databaseUrl()));
                try {
                    const isOnLive =
                        !OWN_COMPUTER.has(host) || (await isLive());
                    if (isOnLive && args.live !== true) {
                        throw new Error(
                            'This is the database of the live site. Only seeds that are meant for it run there, with --live.',
                        );
                    }
                    const seeds = await load();
                    const chosen = await choose(
                        args._.length > 0 ? seedsNamed(seeds, args._) : seeds,
                        args.all === true || args._.length > 0,
                    );
                    if (isOnLive) refuseSamples(chosen);
                    for (const seed of chosen) await runSeed(seed);
                    ui.success(
                        `Finished: ${namesOf(chosen) || 'nothing was chosen'}`,
                    );
                } finally {
                    await close();
                }
            }),
    });
    return defineCommand({
        meta: { description: 'Sample data for development', name: 'seed' },
        subCommands: { list, run },
    });
}

export function seedsNamed(
    seeds: readonly Seed[],
    wanted: readonly string[],
): readonly Seed[] {
    const isNamed = (name: string, word: string): boolean =>
        name === word || name.startsWith(`${word}:`);
    const missing = wanted.filter((word) =>
        seeds.every(({ name }) => !isNamed(name, word)),
    );
    if (missing.length > 0) {
        throw new Error(
            `No seed is called ${missing.join(', ')}. There are: ${namesOf(seeds)}.`,
        );
    }
    return seeds.filter(({ name }) =>
        wanted.some((word) => isNamed(name, word)),
    );
}

function refuseSamples(chosen: readonly Seed[]): void {
    const samples = chosen.filter(({ isForLive }) => isForLive !== true);
    if (samples.length > 0) {
        throw new Error(
            `Only for development, never on the live site: ${namesOf(samples)}.`,
        );
    }
}

async function choose(
    seeds: readonly Seed[],
    isAll: boolean,
): Promise<readonly Seed[]> {
    if (isAll || seeds.length === 1 || !process.stdin.isTTY) return seeds;
    const picked = await multiselect({
        message: 'Which seeds?',
        options: seeds.map(({ name }) => ({ label: name, value: name })),
    });
    return isCancel(picked)
        ? []
        : seeds.filter(({ name }) => picked.includes(name));
}

function hostOf({ hostname, searchParams }: URL): string {
    return searchParams.get('host') ?? hostname;
}

function namesOf(seeds: readonly Seed[]): string {
    return seeds.map(({ name }) => name).join(', ');
}

async function runSeed({ name, run }: Seed): Promise<void> {
    const spinner = startSpinner(name);
    const started = performance.now();
    try {
        await run();
    } catch (error) {
        spinner.fail(name);
        throw error;
    }
    spinner.succeed(`${name} (${(performance.now() - started).toFixed(0)} ms)`);
}

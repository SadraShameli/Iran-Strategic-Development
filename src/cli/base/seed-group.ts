import { isCancel, multiselect } from '@clack/prompts';
import { type CommandDef, defineCommand } from 'citty';

import { attempt } from './attempt';
import { startSpinner } from './spinner';
import { ui } from './ui';

export interface Seed {
    readonly name: string;
    readonly run: () => Promise<void>;
}

export interface SeedSource {
    readonly close: () => Promise<void>;
    readonly databaseUrl: () => string;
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
    load,
}: SeedSource): CommandDef {
    const list = defineCommand({
        meta: { description: 'Show every seed', name: 'list' },
        run: () =>
            attempt(async () => {
                for (const { name } of await load()) ui.note(name);
            }),
    });
    const run = defineCommand({
        args: {
            all: {
                description: 'Run every seed without asking',
                type: 'boolean',
            },
            remote: {
                description: 'Also when the database is not on this computer',
                type: 'boolean',
            },
        },
        meta: {
            description:
                'Fill the database with sample data. Name seeds or groups, such as "iot" or "iot:sensor", or choose from the list',
            name: 'run',
        },
        run: ({ args }) =>
            attempt(async () => {
                const { hostname } = new URL(databaseUrl());
                if (!OWN_COMPUTER.has(hostname) && args.remote !== true) {
                    throw new Error(
                        `The database is on ${hostname}, not on this computer. Add --remote if you mean that one.`,
                    );
                }
                const seeds = await load();
                const chosen =
                    args._.length > 0
                        ? seedsNamed(seeds, args._)
                        : await choose(seeds, args.all === true);
                try {
                    for (const seed of chosen) await runSeed(seed);
                } finally {
                    await close();
                }
                ui.success(
                    `Finished: ${chosen.map(({ name }) => name).join(', ') || 'nothing was chosen'}`,
                );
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
            `No seed is called ${missing.join(', ')}. There are: ${seeds.map(({ name }) => name).join(', ')}.`,
        );
    }
    return seeds.filter(({ name }) =>
        wanted.some((word) => isNamed(name, word)),
    );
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

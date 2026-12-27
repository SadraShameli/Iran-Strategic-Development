import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

import { z } from 'zod';

import { budgetOf, bundleProblems, type RouteBundle } from './weightBudget';

const BUDGETS = 'weight-budgets.json';
const MARGIN = 1.04;
const output = process.env.NEXT_DIST_DIR ?? '.next';

const statsSchema = z.array(
    z.object({ firstLoadChunkPaths: z.array(z.string()), route: z.string() }),
);

const stats = statsSchema.parse(
    JSON.parse(
        await readFile(
            path.join(output, 'diagnostics', 'route-bundle-stats.json'),
            'utf8',
        ),
    ),
);
const files = new Set(stats.flatMap((route) => route.firstLoadChunkPaths));
const chunks = new Map(
    await Promise.all(
        [...files].map(async (file) => {
            const source = await readFile(file);
            return [
                file,
                { bytes: gzipSync(source).length, source: source.toString() },
            ] as const;
        }),
    ),
);
const routes = stats.map(({ firstLoadChunkPaths, route }): RouteBundle => {
    const loaded = firstLoadChunkPaths.flatMap(
        (file) => chunks.get(file) ?? [],
    );
    return {
        kilobytes: loaded.reduce((sum, { bytes }) => sum + bytes, 0) / 1000,
        route: route.replace('/[locale]', '') || '/',
        source: loaded.map(({ source }) => source),
    };
});

if (process.argv.includes('--save')) {
    const measured = routes
        .map(
            ({ kilobytes, route }) =>
                [budgetOf(route), Math.ceil(kilobytes * MARGIN)] as const,
        )
        .toSorted(([, first], [, second]) => first - second);
    await writeFile(
        BUDGETS,
        `${JSON.stringify(Object.fromEntries(measured), null, 4)}\n`,
    );
}

const budgets = z
    .record(z.string(), z.number())
    .parse(JSON.parse(await readFile(BUDGETS, 'utf8')));
const problems = bundleProblems(routes, budgets);
for (const problem of problems) console.error(problem);
if (problems.length > 0) process.exitCode = 1;
else console.log(`${String(routes.length)} routes are within their budget`);

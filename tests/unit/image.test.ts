import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';

const composeSchema = z.object({
    services: z.record(
        z.string(),
        z.object({
            command: z.array(z.string()).optional(),
            extends: z
                .object({ file: z.string(), service: z.string() })
                .optional(),
            oom_score_adj: z.number().optional(),
        }),
    ),
});

describe('the image of the site', () => {
    let image = '';

    beforeAll(async () => {
        image = await readFile(path.join(process.cwd(), 'Dockerfile'), 'utf8');
    });

    it('is never built for an address nobody chose', () => {
        expect(image).toMatch(/^ARG SITE_ADDRESS$/mu);
        expect(image).toContain('RUN : "${SITE_ADDRESS:?');
    });

    it('downloads the packages of the book again only when its layout changes', () => {
        const [packages, source] = ['--package-cache-path', 'COPY . .'].map(
            (step) => image.indexOf(step),
        );

        expect(image.indexOf('COPY typst ./typst')).toBeLessThan(packages ?? 0);
        expect(packages).toBeLessThan(source ?? 0);
    });

    it('installs its packages without knowing the address', () => {
        expect(image.indexOf('bun install')).toBeLessThan(
            image.indexOf('ARG SITE_ADDRESS'),
        );
    });
});

describe('the service on the server', () => {
    let service = '';

    beforeAll(async () => {
        service = await readFile(
            path.join(process.cwd(), 'docker-compose.production.yml'),
            'utf8',
        );
    });

    it('keeps the book in a volume that no deploy can remove', () => {
        expect(service).toMatch(
            /^ {4}database:\n {8}external: true\n {8}name: iran-strategic-development-postgres19$/mu,
        );
    });

    it('builds its image once, so that a deploy without changes replaces nothing', () => {
        expect(service.match(/^ +build:/gmu)).toHaveLength(1);
        expect(service.match(/^ +image: localhost\//gmu)).toHaveLength(1);
        expect(service).toContain('pull_policy: never');
    });

    it.each([
        ['migrate', 1000],
        ['web', 1000],
        ['database', 500],
    ])(
        'gives %s up before other programs when the server is out of memory',
        async (name, order) => {
            const { oom_score_adj } = await serviceIn(
                'docker-compose.production.yml',
                name,
            );

            expect(oom_score_adj).toBe(order);
        },
    );

    it('lets only the migration in as the owner of the database', () => {
        expect(service.match(/postgresql:\/\/postgres:/gu)).toHaveLength(1);
        expect(service).toContain('postgresql://site:');
    });
});

describe('the file Dokploy writes the domains into', () => {
    it('starts nothing when the command of the deploy is missing', async () => {
        const file = await readFile(
            path.join(process.cwd(), 'docker-compose.dokploy.yml'),
            'utf8',
        );

        expect(parse(file)).toEqual({ services: { web: { labels: [] } } });
    });
});

describe.each(['docker-compose.yml', 'docker-compose.production.yml'])(
    'the database of %s',
    (file) => {
        it('writes nothing a person typed into its log', async () => {
            const database = await serviceIn(file, 'database');
            const shared = database.extends;
            const { command } =
                shared === undefined
                    ? database
                    : await serviceIn(shared.file, shared.service);

            expect(command).toEqual(
                expect.arrayContaining([
                    'log_min_error_statement=panic',
                    'log_error_verbosity=terse',
                    'log_parameter_max_length=0',
                    'log_parameter_max_length_on_error=0',
                ]),
            );
        });
    },
);

describe('the command of a deploy', () => {
    const MARK = /--env-file docker\/(deploy-command-\w+\.env) /u;
    let command = '';

    beforeAll(async () => {
        const guide = await readFile(
            path.join(process.cwd(), 'README.md'),
            'utf8',
        );
        command = /^ *(compose -p .+)$/mu.exec(guide)?.[1] ?? '';
    });

    it('stops at its first step when it is an old one', async () => {
        const steps = createHash('sha256')
            .update(command.replace(MARK, ''))
            .digest('hex');
        const name = `deploy-command-${steps.slice(0, 12)}.env`;
        const files = await readdir(path.join(process.cwd(), 'docker'));

        expect(MARK.exec(command.split(' && ')[0] ?? '')?.[1]).toBe(name);
        expect(
            files.filter((file) => file.startsWith('deploy-command')),
        ).toEqual([name]);
    });

    it('is one that Dokploy accepts', () => {
        const [, ...later] = command.split(' && ');

        expect(command).not.toMatch(/[;|`$(){}\\]/u);
        expect(later).toHaveLength(3);
        for (const step of later) expect(step).toMatch(/^docker compose /u);
    });
});

async function serviceIn(file: string, name: string) {
    const text = await readFile(path.join(process.cwd(), file), 'utf8');
    const { services } = composeSchema.parse(parse(text, { merge: true }));
    return services[name] ?? {};
}

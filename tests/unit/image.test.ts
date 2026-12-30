import { readFile } from 'node:fs/promises';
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

const SERVICES = new Set([
    'api',
    'backup',
    'database',
    'migrate',
    'redis',
    'web',
    'worker',
]);
const SHORT = /^[a-z0-9]+(?:_[a-z0-9]+)*$/u;
const FULL = /^\$\{APP_NAME\}_[a-z0-9]+(?:_[a-z0-9]+)*$/u;
const BUILT = /^localhost\/\$\{APP_NAME\}\/[a-z0-9-]+:current$/u;
const ALIAS = /^(?:\$\{APP_NAME\}|iran-strategic-development)-/u;
const TRAEFIK = /^traefik\.http\.(?:routers|services|middlewares)\./u;

const resourcesSchema = z
    .record(
        z.string(),
        z
            .object({
                external: z.boolean().optional(),
                name: z.string().optional(),
            })
            .nullable(),
    )
    .default({});

const namesSchema = z.object({
    name: z.string().optional(),
    networks: resourcesSchema,
    services: z.record(
        z.string(),
        z.object({
            build: z.unknown().optional(),
            container_name: z.string().optional(),
            image: z.string().optional(),
            labels: z.array(z.string()).default([]),
            networks: z
                .union([
                    z.array(z.string()),
                    z.record(
                        z.string(),
                        z
                            .object({ aliases: z.array(z.string()).optional() })
                            .nullable(),
                    ),
                ])
                .default([]),
            volumes: z.array(z.string()).default([]),
        }),
    ),
    volumes: resourcesSchema,
});

describe.each([
    'docker/docker-compose.database.yml',
    'docker/docker-compose.dokploy.yml',
    'docker/docker-compose.production.yml',
])('the names in %s', (file) => {
    it('cannot meet those of another project on the server', async () => {
        const text = await readFile(path.join(process.cwd(), file), 'utf8');
        const compose = namesSchema.parse(parse(text, { merge: true }));

        expect(brokenNames(compose)).toEqual([]);
    });
});

describe('the image of the site', () => {
    let image = '';

    beforeAll(async () => {
        image = await readFile(
            path.join(process.cwd(), 'docker/web/Dockerfile'),
            'utf8',
        );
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
            path.join(process.cwd(), 'docker/docker-compose.production.yml'),
            'utf8',
        );
    });

    it('lets the browser load scripts from the site and Cloudflare alone', () => {
        const scripts = /contentSecurityPolicy=script-src (?<sources>[^;]+)/u
            .exec(service)
            ?.groups?.sources?.split(' ');

        expect(scripts?.filter((source) => !source.startsWith("'"))).toEqual([
            'https://challenges.cloudflare.com',
            'https://static.cloudflareinsights.com',
        ]);
    });

    it('keeps the book in a volume that no deploy can remove', () => {
        expect(service).toMatch(
            /^ {4}database:\n {8}external: true\n {8}name: \$\{APP_NAME\}_postgres19_data$/mu,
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
                'docker/docker-compose.production.yml',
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

describe('the route on the server', () => {
    const labels = new Map<string, string>();
    let networks: unknown;

    beforeAll(async () => {
        const text = await readFile(
            path.join(process.cwd(), 'docker/docker-compose.production.yml'),
            'utf8',
        );
        const { services } = namesSchema.parse(parse(text, { merge: true }));

        networks = services.web?.networks;
        for (const label of services.web?.labels ?? []) {
            const at = label.indexOf('=');
            labels.set(label.slice(0, at), label.slice(at + 1));
        }
    });

    it.each(['web', 'http'])(
        'takes the host of %s from the environment and lets nobody in around Cloudflare',
        (router) => {
            const route = `traefik.http.routers.\${APP_NAME}-${router}`;

            expect(labels.get(`${route}.rule`)).toBe('Host(`${BOOK_HOST}`)');
            expect(labels.get(`${route}.middlewares`)).toMatch(
                /^\$\{APP_NAME\}-cloudflare,/u,
            );
        },
    );

    it('stops a deploy that does not say who Cloudflare is', () => {
        expect(
            labels.get(
                'traefik.http.middlewares.${APP_NAME}-cloudflare.ipallowlist.sourcerange',
            ),
        ).toMatch(/^\$\{CLOUDFLARE_ADDRESSES:\?[^}]+\}$/u);
    });

    it('is on the network that Traefik shares, at the port of the site', () => {
        expect(networks).toEqual(['backend', 'edge']);
        expect(labels.get('traefik.docker.network')).toMatch(
            /^\$\{APP_NAME:\?/u,
        );
        expect(
            labels.get(
                'traefik.http.services.${APP_NAME}-web.loadbalancer.server.port',
            ),
        ).toBe('3000');
    });

    it('sends a visitor of HTTP to HTTPS and a visitor of HTTPS to the site', () => {
        const route = 'traefik.http.routers.${APP_NAME}';

        expect(labels.get(`${route}-http.entrypoints`)).toBe('web');
        expect(labels.get(`${route}-http.service`)).toBe('noop@internal');
        expect(labels.get(`${route}-web.entrypoints`)).toBe('websecure');
        expect(labels.get(`${route}-web.middlewares`)).toBe(
            ['cloudflare', 'headers', 'pack', 'plain']
                .map((one) => `\${APP_NAME}-${one}`)
                .join(','),
        );
    });
});

describe('the file Dokploy reads', () => {
    it('starts nothing when the command of the deploy is missing', async () => {
        const file = await readFile(
            path.join(process.cwd(), 'docker/docker-compose.dokploy.yml'),
            'utf8',
        );

        expect(parse(file)).toEqual({ services: { web: { labels: [] } } });
    });
});

describe.each([
    'docker/docker-compose.yml',
    'docker/docker-compose.production.yml',
])('the database of %s', (file) => {
    it('writes nothing a person typed into its log', async () => {
        const database = await serviceIn(file, 'database');
        const shared = database.extends;
        const { command } =
            shared === undefined
                ? database
                : await serviceIn(
                      path.join('docker', path.basename(shared.file)),
                      shared.service,
                  );

        expect(command).toEqual(
            expect.arrayContaining([
                'log_min_error_statement=panic',
                'log_error_verbosity=terse',
                'log_parameter_max_length=0',
                'log_parameter_max_length_on_error=0',
            ]),
        );
    });
});

describe('the command of a deploy', () => {
    let command = '';

    beforeAll(async () => {
        const guide = await readFile(
            path.join(process.cwd(), 'docker/README.md'),
            'utf8',
        );
        command = /^ *(compose -p .+)$/mu.exec(guide)?.[1] ?? '';
    });

    it('is one that Dokploy accepts', () => {
        const [, ...later] = command.split(' && ');

        expect(command).not.toMatch(/[;|`$(){}\\]/u);
        expect(later).toHaveLength(3);
        for (const step of later) expect(step).toMatch(/^docker compose /u);
    });

    it('reads the same files in every step', () => {
        const files = command
            .split(' && ')
            .map((step) =>
                step.match(/(?:-p|--env-file|--project-directory|-f) \S+/gu),
            );

        expect(files).toEqual(Array.from({ length: 4 }, () => files[0]));
        expect(files[0]).toEqual([
            '-p <app>',
            '--env-file docker/.env',
            '-f docker/docker-compose.production.yml',
            '-f docker/docker-compose.dokploy.yml',
        ]);
    });
});

async function serviceIn(file: string, name: string) {
    const text = await readFile(path.join(process.cwd(), file), 'utf8');
    const { services } = composeSchema.parse(parse(text, { merge: true }));
    return services[name] ?? {};
}

function brokenNames({
    name,
    networks,
    services,
    volumes,
}: z.infer<typeof namesSchema>): string[] {
    const broken: string[] = [];
    const check = (holds: boolean, what: string) => {
        if (!holds) broken.push(what);
    };

    check(name === undefined || name === '${APP_NAME}', `project ${name}`);

    for (const [key, network] of Object.entries(networks)) {
        check(
            network?.external
                ? network.name === '${APP_NAME}'
                : network?.name === undefined && SHORT.test(key),
            `network ${key}`,
        );
    }

    for (const [key, volume] of Object.entries(volumes)) {
        check(
            volume?.external
                ? FULL.test(volume.name ?? '')
                : volume?.name === undefined && SHORT.test(key),
            `volume ${key}`,
        );
    }

    for (const [key, service] of Object.entries(services)) {
        const image = service.image ?? '';
        const major = /^postgres:(?<major>\d+)/u.exec(image)?.groups?.major;

        check(SERVICES.has(key), `service ${key}`);
        check(service.container_name === undefined, `container of ${key}`);
        check(
            (!service.build && !image.startsWith('localhost/')) ||
                BUILT.test(image),
            `image ${image}`,
        );
        check(!image.startsWith('redis:') || key === 'redis', `redis ${key}`);

        if (major !== undefined) {
            const data = service.volumes[0]?.split(':')[0] ?? '';

            check(key === 'database', `PostgreSQL ${key}`);
            check(
                volumes[data]?.name === `\${APP_NAME}_postgres${major}_data`,
                `data of ${key}`,
            );
        }

        for (const mount of service.volumes) {
            check(
                Object.hasOwn(volumes, mount.split(':')[0] ?? ''),
                `mount ${mount}`,
            );
        }

        if (!Array.isArray(service.networks)) {
            for (const network of Object.values(service.networks)) {
                for (const alias of network?.aliases ?? []) {
                    check(ALIAS.test(alias), `alias ${alias}`);
                }
            }
        }

        for (const label of service.labels.filter((one) => TRAEFIK.test(one))) {
            check(
                label.split('.')[3]?.startsWith('${APP_NAME}-') === true,
                `Traefik ${label}`,
            );
        }
    }

    return broken;
}

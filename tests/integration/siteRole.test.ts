import { randomBytes } from 'node:crypto';

import postgres, { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
    type SampleDatabase,
    startEmptyDatabase,
} from '~tests/stubs/sampleBook';
import { ThrowawayPostgres } from '~tests/stubs/ThrowawayPostgres';

import { grantSiteRole, SITE_ROLE } from '~/server/db/siteRole';

const HOOK_TIMEOUT_MS = 180_000;

const isDockerReady = await ThrowawayPostgres.isAvailable();

describe.skipIf(!isDockerReady)(
    'the login of the site in the database (needs Docker)',
    () => {
        let database: SampleDatabase;
        let owner: Sql;
        let site: Sql;

        beforeAll(async () => {
            database = await startEmptyDatabase();
            owner = postgres(database.url, { max: 1 });
            const password = randomBytes(24).toString('hex');
            await grantSiteRole(owner, password);
            await grantSiteRole(owner, password);
            const address = new URL(database.url);
            address.username = SITE_ROLE;
            address.password = password;
            site = postgres(address.href, { max: 1 });
        }, HOOK_TIMEOUT_MS);

        afterAll(async () => {
            await Promise.all([site.end(), owner.end()]);
            await database.stop();
        });

        it('may read and write rows', async () => {
            await site`
            insert into "user" (id, name, email, email_verified, created_at, updated_at)
            values ('1', 'Reader', 'reader@example.org', true, now(), now())
        `;
            await site`update "user" set name = 'Writer' where id = '1'`;

            expect(await site`select name from "user"`).toMatchObject([
                { name: 'Writer' },
            ]);

            await site`delete from "user" where id = '1'`;
        });

        it.each([
            'create table extra (id int)',
            'drop table "user"',
            'truncate "user"',
            'create role other',
            `copy "user" to program 'true'`,
            'select * from drizzle.__drizzle_migrations',
        ])('may not: %s', async (statement) => {
            await expect(site.unsafe(statement)).rejects.toThrow(
                /permission denied|must be owner/u,
            );
        });
    },
);

import type { ISql, Sql } from 'postgres';

export const SITE_ROLE = 'site';

const RIGHTS =
    'login nosuperuser nocreatedb nocreaterole noreplication nobypassrls';

export async function hasSiteRole(connection: ISql): Promise<boolean> {
    const [known] = await connection`
        select from pg_roles where rolname = ${SITE_ROLE}
    `;
    return known !== undefined;
}

export async function grantSiteRole(
    owner: Sql,
    password: string,
): Promise<void> {
    await owner.begin(async (transaction) => {
        const isKnown = await hasSiteRole(transaction);
        const [statement] = await transaction<{ text: string }[]>`
            select format(
                ${`${isKnown ? 'alter' : 'create'} role %I with ${RIGHTS} password %L`}::text,
                ${SITE_ROLE}::text,
                ${password}::text
            ) as text
        `;
        if (!statement) throw new Error('The role of the site has no text.');
        await transaction.unsafe(statement.text);
        await transaction.unsafe(`
            grant usage on schema public to ${SITE_ROLE};
            grant select, insert, update, delete
                on all tables in schema public to ${SITE_ROLE};
            grant usage, select
                on all sequences in schema public to ${SITE_ROLE};
        `);
    });
}

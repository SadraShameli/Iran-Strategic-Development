import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Site {
    readonly address: string;
    readonly databaseVariable: string;
    readonly name: string;
    readonly port: number;
    readonly state: string;
}

export const E2E_DIST_DIR = '.next-e2e';
export const E2E_HOST = 'localhost';
export const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));

const FIRST_PORT = 20_000;
const CHECKOUTS = 5000;
const PORTS_PER_CHECKOUT = 4;

const port = Number(process.env.E2E_PORT ?? portOfCheckout());

export const READING_SITE = siteAt('reading', port);
export const CHANGING_SITE = siteAt('changing', port + 1);
export const BREAKING_SITE = siteAt('breaking', port + 2);
export const SITES = [READING_SITE, CHANGING_SITE, BREAKING_SITE];
export const REPORTS_PORT = port + 3;
export const RELEASE = '20261227-invented';

function portOfCheckout(): number {
    const digest = createHash('sha256').update(repositoryRoot).digest();
    const place = digest.readUInt32BE() % CHECKOUTS;
    return FIRST_PORT + PORTS_PER_CHECKOUT * place;
}

function siteAt(name: string, ownPort: number): Site {
    return {
        address: `http://${E2E_HOST}:${String(ownPort)}`,
        databaseVariable: `E2E_${name.toUpperCase()}_DATABASE_URL`,
        name,
        port: ownPort,
        state: path.join(repositoryRoot, '.cache', 'e2e', `${name}.json`),
    };
}

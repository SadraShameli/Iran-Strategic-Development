import { execFile } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);

const IMAGE =
    'postgres:19.0-alpine@sha256:6b82e2d3451fb17269ec8993e3aaad8e02f8d729c8c207a0a3cb83a3e938b6b8';
const PORT = '5432/tcp';
const POLL_MS = 250;
const READY_TIMEOUT_MS = 60_000;

export class ThrowawayPostgres {
    static async isAvailable(): Promise<boolean> {
        try {
            await run('docker', ['info']);
            return true;
        } catch {
            return false;
        }
    }

    static async start(): Promise<ThrowawayPostgres> {
        const { stdout } = await run('docker', [
            'run',
            '--detach',
            '--rm',
            '--env=POSTGRES_HOST_AUTH_METHOD=trust',
            '--publish=127.0.0.1::5432',
            '--tmpfs=/var/lib/postgresql',
            IMAGE,
        ]);
        const container = stdout.trim();
        await waitUntilReady(container);
        const mapping = await run('docker', ['port', container, PORT]);
        return new ThrowawayPostgres(
            container,
            `postgresql://postgres@${mapping.stdout.trim()}/postgres`,
        );
    }

    private constructor(
        private readonly container: string,
        readonly url: string,
    ) {}

    async stop(): Promise<void> {
        await run('docker', ['rm', '--force', this.container]);
    }
}

async function isReady(container: string): Promise<boolean> {
    try {
        await run('docker', [
            'exec',
            container,
            'pg_isready',
            '--host=127.0.0.1',
            '--username=postgres',
        ]);
        return true;
    } catch {
        return false;
    }
}

async function waitUntilReady(container: string): Promise<void> {
    const deadline = Date.now() + READY_TIMEOUT_MS;
    while (!(await isReady(container))) {
        if (Date.now() > deadline) {
            throw new Error(`${IMAGE} did not become ready.`);
        }
        await sleep(POLL_MS);
    }
}

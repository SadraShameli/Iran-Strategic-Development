import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);

const IMAGE =
    'postgres:19.0-alpine@sha256:6b82e2d3451fb17269ec8993e3aaad8e02f8d729c8c207a0a3cb83a3e938b6b8';
const PORT = '5432/tcp';
const POLL_MS = 250;
const READY_TIMEOUT_MS = 60_000;
const UNTIL_THE_RUN_ENDS = 'docker-entrypoint.sh postgres & read -r _';

export class ThrowawayPostgres {
    static async isAvailable(): Promise<boolean> {
        try {
            await run('docker', ['info']);
            return true;
        } catch {
            return false;
        }
    }

    static async isRunning(name: string): Promise<boolean> {
        const { stdout } = await run('docker', [
            'ps',
            '--quiet',
            `--filter=name=^${name}$`,
        ]);
        return stdout.trim() !== '';
    }

    static async start(): Promise<ThrowawayPostgres> {
        await fetchImage();
        const name = `book-tests-${crypto.randomUUID()}`;
        const container = spawn(
            'docker',
            [
                'run',
                '--interactive',
                '--rm',
                `--name=${name}`,
                '--env=POSTGRES_HOST_AUTH_METHOD=trust',
                '--publish=127.0.0.1::5432',
                '--tmpfs=/var/lib/postgresql',
                IMAGE,
                'sh',
                '-c',
                UNTIL_THE_RUN_ENDS,
            ],
            { stdio: ['pipe', 'ignore', 'ignore'] },
        );
        await waitUntilReady(name, container);
        const mapping = await run('docker', ['port', name, PORT]);
        return new ThrowawayPostgres(
            container,
            name,
            `postgresql://postgres@${mapping.stdout.trim()}/postgres`,
        );
    }

    private constructor(
        private readonly container: ChildProcess,
        readonly name: string,
        readonly url: string,
    ) {}

    async stop(): Promise<void> {
        const ended = once(this.container, 'exit');
        this.container.stdin?.end();
        await ended;
    }
}

async function fetchImage(): Promise<void> {
    try {
        await run('docker', ['image', 'inspect', IMAGE]);
    } catch {
        await run('docker', ['pull', IMAGE]);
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

async function waitUntilReady(
    name: string,
    container: ChildProcess,
): Promise<void> {
    const deadline = Date.now() + READY_TIMEOUT_MS;
    while (!(await isReady(name))) {
        if (container.exitCode !== null || Date.now() > deadline) {
            throw new Error(`${IMAGE} did not become ready.`);
        }
        await sleep(POLL_MS);
    }
}

import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, open, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { E2E_DIST_DIR, E2E_HOST, repositoryRoot, type Site } from './isolation';
import { siteEnvironment } from './sampleSite';

const PROGRAM = path.join(repositoryRoot, E2E_DIST_DIR, 'site');
const READY_PATH = '/en/login';
const READY_TIMEOUT_MS = 60_000;
const STOP_TIMEOUT_MS = 10_000;
const POLL_MS = 100;

export class SiteServer {
    static async start(
        site: Site,
        databaseUrl: string,
        output: string,
    ): Promise<SiteServer> {
        await expectProgram();
        if ((await statusOf(site)) !== null) {
            throw new Error(
                `Something else already answers at ${site.address}. Stop it, or choose another port with E2E_PORT.`,
            );
        }
        await mkdir(output, { recursive: true });
        const log = path.join(output, 'server.log');
        const sink = await open(log, 'w');
        const child = spawn(PROGRAM, {
            cwd: repositoryRoot,
            detached: true,
            env: {
                ...siteEnvironment(databaseUrl),
                BETTER_AUTH_URL: site.address,
                BOOK_OUTPUT_DIRECTORY: path.join(output, 'book'),
                BOOK_ROOT: repositoryRoot,
                HOSTNAME: E2E_HOST,
                NODE_ENV: 'production',
                PORT: String(site.port),
            },
            stdio: ['ignore', sink.fd, sink.fd],
        });
        await sink.close();
        const server = new SiteServer(child, site);
        try {
            await server.#untilReady();
            return server;
        } catch (error) {
            const told = await readFile(log, 'utf8');
            await server.stop();
            throw new Error(`The ${site.name} site did not start:\n${told}`, {
                cause: error,
            });
        }
    }

    private constructor(
        private readonly child: ChildProcess,
        private readonly site: Site,
    ) {}

    get #isRunning(): boolean {
        return this.child.exitCode === null && this.child.signalCode === null;
    }

    async #untilReady(): Promise<void> {
        const deadline = Date.now() + READY_TIMEOUT_MS;
        while ((await statusOf(this.site)) !== 200) {
            if (!this.#isRunning) throw new Error('The server stopped.');
            if (Date.now() > deadline) throw new Error('The server is slow.');
            await delay(POLL_MS);
        }
    }

    #signal(signal: NodeJS.Signals): void {
        const { pid } = this.child;
        if (pid !== undefined && this.#isRunning) process.kill(-pid, signal);
    }

    async stop(): Promise<void> {
        if (!this.#isRunning) return;
        const exited = once(this.child, 'exit');
        this.#signal('SIGTERM');
        await Promise.race([exited, delay(STOP_TIMEOUT_MS)]);
        this.#signal('SIGKILL');
    }
}

async function expectProgram(): Promise<void> {
    try {
        await stat(PROGRAM);
    } catch (error) {
        throw new Error(
            'The site for the browser tests is not built yet. Run `bun run test:e2e`, which builds it first.',
            { cause: error },
        );
    }
}

async function statusOf({ address }: Site): Promise<null | number> {
    try {
        const { status } = await fetch(`${address}${READY_PATH}`);
        return status;
    } catch {
        return null;
    }
}

import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { open, readFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import {
    E2E_ADDRESS,
    E2E_DIST_DIR,
    E2E_HOST,
    E2E_PORT,
    repositoryRoot,
} from './isolation';
import { siteEnvironment } from './sampleSite';

const NEXT = path.join(repositoryRoot, 'node_modules', '.bin', 'next');
const READY_TIMEOUT_MS = 180_000;
const STOP_TIMEOUT_MS = 10_000;
const POLL_MS = 500;
const WARM_PATHS = [
    '/en',
    '/en/login',
    '/en/contact',
    '/en/dashboard',
    '/en/book',
    '/en/edit',
    '/en/search',
    '/en/research',
    '/api/book/build',
    '/api/book/chapters/start',
    '/api/book/check',
    '/api/book/content',
    '/api/book/diff',
    '/api/book/highlight',
    '/api/book/history',
    '/api/book/restore',
    '/api/book/structure',
    '/api/contact',
    '/api/research/document',
    '/api/research/index',
    '/api/research/search',
];

export class SiteServer {
    static async start(
        databaseUrl: string,
        output: string,
    ): Promise<SiteServer> {
        const log = path.join(output, 'server.log');
        const sink = await open(log, 'w');
        const child = spawn(
            NEXT,
            ['dev', '--port', String(E2E_PORT), '--hostname', E2E_HOST],
            {
                cwd: repositoryRoot,
                detached: true,
                env: {
                    ...siteEnvironment(databaseUrl),
                    BETTER_AUTH_URL: E2E_ADDRESS,
                    BOOK_OUTPUT_DIRECTORY: path.join(output, 'book'),
                    NEXT_DIST_DIR: E2E_DIST_DIR,
                    NODE_ENV: 'development',
                },
                stdio: ['ignore', sink.fd, sink.fd],
            },
        );
        await sink.close();
        const server = new SiteServer(child, log);
        try {
            await server.#untilReady();
            return server;
        } catch (error) {
            const told = await readFile(log, 'utf8');
            await server.stop();
            throw new Error(`The site did not start:\n${told}`, {
                cause: error,
            });
        }
    }

    private constructor(
        private readonly child: ChildProcess,
        readonly log: string,
    ) {}

    get #isRunning(): boolean {
        return this.child.exitCode === null && this.child.signalCode === null;
    }

    async #hasBuiltBook(): Promise<boolean> {
        try {
            const response = await fetch(`${E2E_ADDRESS}/api/book/snapshot`);
            return response.ok;
        } catch {
            return false;
        }
    }

    async #untilReady(): Promise<void> {
        const deadline = Date.now() + READY_TIMEOUT_MS;
        while (!(await this.#hasBuiltBook())) {
            if (!this.#isRunning) throw new Error('The server stopped.');
            if (Date.now() > deadline) throw new Error('The server is slow.');
            await delay(POLL_MS);
        }
        for (const page of WARM_PATHS) await fetch(`${E2E_ADDRESS}${page}`);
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

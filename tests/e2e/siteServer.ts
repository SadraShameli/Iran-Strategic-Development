import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { open, readFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';

import {
    E2E_ADDRESS,
    E2E_DIST_DIR,
    E2E_HOST,
    E2E_PORT,
    HOSTED_ADDRESS,
    HOSTED_PORT,
    repositoryRoot,
} from './isolation';
import { siteEnvironment } from './sampleSite';

const run = promisify(execFile);
const NEXT = path.join(repositoryRoot, 'node_modules', '.bin', 'next');
const PROGRAM = path.join(repositoryRoot, E2E_DIST_DIR, 'site');
const READY_TIMEOUT_MS = 180_000;
const STOP_TIMEOUT_MS = 10_000;
const POLL_MS = 500;
const BUILD_LOG_BYTES = 16 * 1024 * 1024;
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

interface Site {
    readonly address: string;
    readonly command: readonly [program: string, ...options: string[]];
    readonly mode: 'development' | 'production';
    readonly readyPath: string;
    readonly settings: Readonly<Record<string, string>>;
    readonly warmPaths: readonly string[];
}

const DEVELOPMENT: Site = {
    address: E2E_ADDRESS,
    command: [
        'bun',
        '--bun',
        NEXT,
        'dev',
        '--port',
        String(E2E_PORT),
        '--hostname',
        E2E_HOST,
    ],
    mode: 'development',
    readyPath: '/api/book/snapshot',
    settings: {},
    warmPaths: WARM_PATHS,
};
const HOSTED: Site = {
    address: HOSTED_ADDRESS,
    command: [PROGRAM],
    mode: 'production',
    readyPath: '/en/login',
    settings: {
        BOOK_ROOT: repositoryRoot,
        HOSTNAME: E2E_HOST,
        PORT: String(HOSTED_PORT),
    },
    warmPaths: [],
};

export class SiteServer {
    static async start(
        databaseUrl: string,
        output: string,
    ): Promise<SiteServer> {
        return SiteServer.#run(DEVELOPMENT, databaseUrl, output);
    }

    static async startHosted(
        databaseUrl: string,
        output: string,
    ): Promise<SiteServer> {
        await run('bun', ['run', 'build:site'], {
            cwd: repositoryRoot,
            env: environmentOf(HOSTED, databaseUrl, output),
            maxBuffer: BUILD_LOG_BYTES,
        });
        return SiteServer.#run(HOSTED, databaseUrl, output);
    }

    static async #run(
        site: Site,
        databaseUrl: string,
        output: string,
    ): Promise<SiteServer> {
        const log = path.join(output, 'server.log');
        const sink = await open(log, 'w');
        const [program, ...options] = site.command;
        const child = spawn(program, options, {
            cwd: repositoryRoot,
            detached: true,
            env: environmentOf(site, databaseUrl, output),
            stdio: ['ignore', sink.fd, sink.fd],
        });
        await sink.close();
        const server = new SiteServer(child, log, site);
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
        private readonly site: Site,
    ) {}

    get #isRunning(): boolean {
        return this.child.exitCode === null && this.child.signalCode === null;
    }

    async #isReady(): Promise<boolean> {
        const { address, readyPath } = this.site;
        try {
            const response = await fetch(`${address}${readyPath}`);
            return response.ok;
        } catch {
            return false;
        }
    }

    async #untilReady(): Promise<void> {
        const deadline = Date.now() + READY_TIMEOUT_MS;
        while (!(await this.#isReady())) {
            if (!this.#isRunning) throw new Error('The server stopped.');
            if (Date.now() > deadline) throw new Error('The server is slow.');
            await delay(POLL_MS);
        }
        const { address, warmPaths } = this.site;
        for (const page of warmPaths) await fetch(`${address}${page}`);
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

function environmentOf(
    site: Site,
    databaseUrl: string,
    output: string,
): NodeJS.ProcessEnv {
    return {
        ...siteEnvironment(databaseUrl),
        BETTER_AUTH_URL: site.address,
        BOOK_OUTPUT_DIRECTORY: path.join(output, 'book'),
        NEXT_DIST_DIR: E2E_DIST_DIR,
        NODE_ENV: site.mode,
        ...site.settings,
    };
}

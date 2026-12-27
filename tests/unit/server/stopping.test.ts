import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { Agent, get } from 'node:http';
import { connect } from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { afterEach, expect, it } from 'vitest';

const SOURCE = path.join(process.cwd(), 'src/server/stopping.ts');
const CUT_OFF_AFTER_MS = 1500;
const STOPPED_BY_NEXT = 143;
const LIKE_NEXT = `
    const { createServer } = await import('node:http');
    const { endWithoutWaiting } = await import(${JSON.stringify(SOURCE)});
    endWithoutWaiting(${String(CUT_OFF_AFTER_MS)});
    const server = createServer((request, response) => {
        request.resume().on('end', () => {
            setTimeout(() => response.end('page'), 300);
        });
    });
    server.keepAliveTimeout = 95_000;
    process.on('SIGTERM', () => {
        server.close(() => process.exit(${String(STOPPED_BY_NEXT)}));
    });
    server.listen(0, '127.0.0.1', () => console.log(server.address().port));
`;

const sites: ChildProcess[] = [];

afterEach(() => {
    for (const site of sites.splice(0)) site.kill('SIGKILL');
});

async function startSite(): Promise<{ port: number; site: ChildProcess }> {
    const site = spawn('bun', ['--eval', LIKE_NEXT], {
        stdio: ['ignore', 'pipe', 'ignore'],
    });
    sites.push(site);
    const [said] = (await once(site.stdout, 'data')) as [Buffer];
    return { port: Number(said.toString()), site };
}

async function stop(site: ChildProcess): Promise<number> {
    const ended = once(site, 'exit');
    const start = performance.now();
    site.kill('SIGTERM');
    await expect(ended).resolves.toEqual([STOPPED_BY_NEXT, null]);
    return performance.now() - start;
}

it('stops once the last answer is out, although its connection is kept', async () => {
    const { port, site } = await startSite();
    const agent = new Agent({ keepAlive: true });
    const answer = once(get({ agent, host: '127.0.0.1', port }), 'response');
    await delay(100);

    const took = await stop(site);

    const [{ statusCode }] = (await answer) as [{ statusCode: number }];
    expect(statusCode).toBe(200);
    expect(took).toBeLessThan(CUT_OFF_AFTER_MS);
    agent.destroy();
});

it('cuts off somebody who sends for ever', async () => {
    const { port, site } = await startSite();
    const visitor = connect(port, '127.0.0.1');
    await once(visitor, 'connect');
    visitor.write(
        'POST / HTTP/1.1\r\nHost: site\r\nContent-Length: 500\r\n\r\n',
    );
    await delay(100);

    const took = await stop(site);

    expect(took).toBeGreaterThanOrEqual(CUT_OFF_AFTER_MS - 100);
    visitor.destroy();
});

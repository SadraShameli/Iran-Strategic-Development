import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';
import { setTimeout as delay } from 'node:timers/promises';
import { gunzipSync } from 'node:zlib';

import { z } from 'zod';

export type SentItem = z.infer<typeof itemSchema>;

interface SentReport {
    readonly headers: Readonly<Record<string, unknown>>;
    readonly items: readonly SentItem[];
    readonly text: string;
}

const HOST = '127.0.0.1';
const POLL_MS = 25;
const PATIENCE_MS = 5000;

const itemSchema = z.looseObject({});

export class ReportReceiver {
    static async start(port = 0): Promise<ReportReceiver> {
        const received: SentReport[] = [];
        const server = createServer((request, response) => {
            void buffer(request).then((bytes) => {
                const { 'content-encoding': packing } = request.headers;
                const body = (
                    packing === 'gzip' ? gunzipSync(bytes) : bytes
                ).toString();
                if (request.method === 'POST') {
                    received.push({
                        headers: request.headers,
                        items: itemsOf(body),
                        text: body,
                    });
                }
                response.setHeader('Content-Type', 'application/json');
                response.end(
                    request.method === 'POST' ? '{}' : JSON.stringify(received),
                );
            });
        });
        await new Promise<void>((resolve) => {
            server.listen(port, HOST, resolve);
        });
        return new ReportReceiver(server, received);
    }

    private constructor(
        private readonly server: Server,
        private readonly received: readonly SentReport[],
    ) {}

    get dsn(): string {
        const { port } = this.server.address() as AddressInfo;
        return dsnAt(port);
    }

    get reports(): readonly SentReport[] {
        return this.received;
    }

    get errors(): readonly SentItem[] {
        return this.received
            .flatMap(({ items }) => items)
            .filter((item) => 'exception' in item);
    }

    async errorsUntil(count: number): Promise<readonly SentItem[]> {
        const deadline = Date.now() + PATIENCE_MS;
        while (this.errors.length < count && Date.now() < deadline) {
            await delay(POLL_MS);
        }
        return this.errors;
    }

    async stop(): Promise<void> {
        this.server.closeAllConnections();
        await new Promise((resolve) => {
            this.server.close(resolve);
        });
    }
}

export function dsnAt(port: number): string {
    return `http://invented@${HOST}:${String(port)}/1`;
}

function itemsOf(body: string): SentItem[] {
    return body
        .split('\n')
        .filter((line) => line !== '')
        .map((line) => itemSchema.parse(JSON.parse(line)));
}

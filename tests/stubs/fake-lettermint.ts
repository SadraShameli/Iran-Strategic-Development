import { once } from 'node:events';
import {
    createServer,
    type IncomingMessage,
    type Server,
    type ServerResponse,
} from 'node:http';
import { text } from 'node:stream/consumers';
import { setTimeout as sleep } from 'node:timers/promises';

import { z } from 'zod';

const HOST = '127.0.0.1';

const mailSchema = z.object({
    from: z.string(),
    headers: z.record(z.string(), z.string()),
    html: z.string(),
    reply_to: z.array(z.string()).optional(),
    subject: z.string(),
    text: z.string(),
    to: z.array(z.string()),
});

export interface FakeAnswer {
    readonly afterMs?: number;
    readonly body?: unknown;
    readonly headers?: Readonly<Record<string, string>>;
    readonly isBroken?: boolean;
    readonly isTaken: boolean;
    readonly status?: number;
}

export interface Asked {
    readonly body: string;
    readonly key: string;
    readonly token: string;
}

type Mail = z.infer<typeof mailSchema>;

interface Known {
    readonly body: string;
    readonly result: 'failed' | 'running' | `message-${string}`;
}

const TAKEN: FakeAnswer = { isTaken: true };

export class FakeLettermint {
    static async start(port = 0): Promise<FakeLettermint> {
        const fake = new FakeLettermint();
        fake.#server.listen(port, HOST);
        await once(fake.#server, 'listening');
        return fake;
    }

    #answers: readonly FakeAnswer[] = [];
    readonly #known = new Map<string, Known>();
    #refused: null | string = null;
    readonly #server: Server;
    readonly asked: Asked[] = [];
    readonly delivered: Mail[] = [];

    private constructor() {
        this.#server = createServer((request, response) => {
            void this.#answer(request, response);
        });
    }

    get isIdle(): boolean {
        return [...this.#known.values()].every(
            ({ result }) => result !== 'running',
        );
    }

    get url(): string {
        const address = this.#server.address();
        if (address === null || typeof address === 'string') {
            throw new Error('The fake is not started.');
        }
        return `http://${HOST}:${String(address.port)}`;
    }

    async #answer(
        request: IncomingMessage,
        response: ServerResponse,
    ): Promise<void> {
        if (request.method === 'GET') {
            this.#show(request.url ?? '', response);
            return;
        }
        const body = await text(request);
        const { headers } = request;
        const key = String(headers['idempotency-key']);
        const token = String(headers['x-lettermint-token']);
        this.asked.push({ body, key, token });
        if (this.#refused !== null && body.includes(this.#refused)) {
            reply(response, 422, { message: 'Something is wrong.' });
            return;
        }
        const place = `${token} ${key}`;
        const known = this.#known.get(place);
        if (known !== undefined) {
            answerKnown(response, known, body);
            return;
        }
        const [answer = TAKEN, ...others] = this.#answers;
        this.#answers = others;
        this.#known.set(place, { body, result: 'running' });
        const result = answer.isTaken ? this.#take(body) : 'failed';
        if (answer.afterMs !== undefined) await sleep(answer.afterMs);
        const status = answer.status ?? 202;
        if (answer.isTaken) {
            const isKnown = status < 500;
            this.#known.set(place, {
                body,
                result: isKnown ? result : 'failed',
            });
        } else if (status < 500 || answer.isBroken === true) {
            this.#known.delete(place);
        } else {
            this.#known.set(place, { body, result });
        }
        if (answer.isBroken === true) {
            request.socket.destroy();
            return;
        }
        reply(
            response,
            status,
            answer.body ?? { message_id: result, status: 'pending' },
            answer.headers,
        );
    }

    #show(url: string, response: ServerResponse): void {
        const mail = this.delivered[Number(url.slice(1)) - 1];
        const list = this.delivered.map(
            ({ to }, place) =>
                `<li><a href="/${String(place + 1)}">Mail ${String(place + 1)}</a> to ${to.join(', ')}</li>`,
        );
        response.setHeader('content-type', 'text/html; charset=utf-8');
        response.end(
            mail?.html ?? `<title>Inbox</title><ol>${list.join('')}</ol>`,
        );
    }

    #take(body: string): Known['result'] {
        this.delivered.push(mailSchema.parse(JSON.parse(body)));
        return `message-${String(this.delivered.length)}`;
    }

    answerWith(...answers: readonly FakeAnswer[]): void {
        this.#answers = answers;
    }

    refuseAlways(words: string): void {
        this.#refused = words;
    }

    async stop(): Promise<void> {
        this.#server.closeAllConnections();
        this.#server.close();
        await once(this.#server, 'close');
    }
}

function answerKnown(
    response: ServerResponse,
    { body: first, result }: Known,
    body: string,
): void {
    const conflict = (reason: string, isUnknown: boolean) => {
        reply(response, 409, {
            error: {
                code: 'IDEMPOTENCY_CONFLICT',
                details: { outcome_unknown: isUnknown, reason },
                message: 'The key was used before.',
            },
        });
    };
    if (first !== body) {
        conflict('invalid_idempotent_request', false);
    } else if (result === 'running' || result === 'failed') {
        conflict('concurrent_idempotent_requests', result === 'failed');
    } else {
        reply(response, 202, { message_id: result, status: 'pending' });
    }
}

function reply(
    response: ServerResponse,
    status: number,
    body: unknown,
    headers: Readonly<Record<string, string>> = {},
): void {
    response.writeHead(status, {
        'content-type': 'application/json',
        ...headers,
    });
    response.end(typeof body === 'string' ? body : JSON.stringify(body));
}

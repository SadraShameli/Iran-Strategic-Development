import { visitorAddress } from './scrub.ts';

const MOST_BYTES = 1024 ** 2;
const LONGEST_WAIT_MS = 5000;
const Status = {
    Invalid: 400,
    NotFound: 404,
    NoLength: 411,
    TooLarge: 413,
    TooSlow: 504,
} as const;
const PASSED_ON = ['content-length', 'origin', 'user-agent'] as const;
const PASSED_BACK = ['retry-after', 'x-sentry-rate-limits'] as const;
const ERROR_FOLLOWS = '{"type":"event"}';

function pick(headers: Headers, names: readonly string[]): Headers {
    const picked = new Headers();
    for (const name of names) {
        const value = headers.get(name);
        if (value !== null) {
            picked.set(name, value);
        }
    }
    return picked;
}

function answer(status: number, headers?: Headers): Response {
    return new Response(null, { ...(headers && { headers }), status });
}

function withAddress(report: string, address: string): string {
    const sent: unknown = JSON.parse(report);
    const user: unknown =
        typeof sent === 'object' && sent !== null && 'user' in sent
            ? sent.user
            : null;
    return JSON.stringify(
        Object.assign({}, sent, {
            user: Object.assign({}, user, { ip_address: address }),
        }),
    );
}

function addressed(
    body: ArrayBuffer,
    address: null | string,
): ArrayBuffer | string {
    const lines = new TextDecoder().decode(body).split('\n');
    if (address === null || !lines.includes(ERROR_FOLLOWS)) {
        return body;
    }
    return lines
        .map((line, place) =>
            lines[place - 1] === ERROR_FOLLOWS
                ? withAddress(line, address)
                : line,
        )
        .join('\n');
}

async function passOn(report: Request): Promise<Response> {
    const { handleTunnelRequestIfMatched } = await import('@sentry/nextjs');
    const taken = await handleTunnelRequestIfMatched(report);
    if (taken === undefined) {
        return answer(Status.NotFound);
    }
    await taken.body?.cancel();
    return answer(taken.status, pick(taken.headers, PASSED_BACK));
}

async function tooSlow(): Promise<Response> {
    await new Promise((resolve) => {
        setTimeout(resolve, LONGEST_WAIT_MS).unref();
    });
    return answer(Status.TooSlow);
}

export async function POST(request: Request): Promise<Response> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
        return answer(Status.NotFound);
    }
    const { headers } = request;
    const bytes = Number(headers.get('content-length'));
    if (bytes === 0) {
        return answer(Status.NoLength);
    }
    if (bytes > MOST_BYTES) {
        return answer(Status.TooLarge);
    }
    const address = visitorAddress(headers.get('x-forwarded-for'));
    let body: ArrayBuffer | string;
    try {
        body = addressed(await request.arrayBuffer(), address);
    } catch {
        return answer(Status.Invalid);
    }
    const report = new Request(request.url, {
        body,
        headers: pick(headers, PASSED_ON),
        method: 'POST',
    });
    return Promise.race([passOn(report), tooSlow()]);
}

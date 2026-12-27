import { CHOICES } from './choices.ts';
import { cleanReport, cleanSpan, visitorAddress } from './scrub.ts';

type ErrorReport = Parameters<typeof cleanReport>[0];
type SpanReport = Parameters<typeof cleanSpan>[0];
type HasRoom = (address: string) => boolean;

interface Door {
    readonly hasRecordings?: boolean;
    readonly visitorOf?: (headers: Headers) => Promise<null | string>;
}

interface Sender {
    readonly address: null | string;
    readonly hasRoom: HasRoom;
    readonly headers: Headers;
    readonly visitorOf: NonNullable<Door['visitorOf']>;
}

const MOST_BYTES = 200_000;
const MOST_BYTES_OF_RECORDING = 1024 ** 2;
const MOST_ITEMS = 10;
const MOST_SPANS = 100;
const LONGEST_WAIT_MS = 5000;
const MINUTE_MS = 60 * 1000;
const REPORTS_A_MINUTE = { inAll: 300, ofOne: 30, withinMs: MINUTE_MS };
const ERRORS_A_DAY = { inAll: 500, ofOne: 50, withinMs: 24 * 60 * MINUTE_MS };
const Status = {
    Invalid: 400,
    NoContent: 204,
    NotFound: 404,
    NoLength: 411,
    TooLarge: 413,
    TooMany: 429,
    TooSlow: 504,
} as const;
const PASSED_ON = ['origin', 'user-agent'] as const;
const PASSED_BACK = ['retry-after', 'x-sentry-rate-limits'] as const;
const COME_BACK = new Headers({ 'retry-after': String(MINUTE_MS / 1000) });

function answer(status: number, headers?: Headers): Response {
    return new Response(null, { ...(headers && { headers }), status });
}

function limitOf({ inAll, ofOne, withinMs }: typeof REPORTS_A_MINUTE): HasRoom {
    const counts = new Map<string, number>();
    const window = { count: 0, endsAt: 0 };
    return (address) => {
        const now = Date.now();
        if (now >= window.endsAt) {
            counts.clear();
            Object.assign(window, { count: 0, endsAt: now + withinMs });
        }
        const own = counts.get(address) ?? 0;
        if (own >= ofOne || window.count >= inAll) {
            return false;
        }
        counts.set(address, own + 1);
        window.count += 1;
        return true;
    };
}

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

function read<Kind extends object>(line: string, start: Kind): Kind {
    const said: unknown = JSON.parse(line);
    return Object.assign(start, said);
}

async function knownVisitor({
    headers,
    visitorOf,
}: Sender): Promise<null | string> {
    try {
        return await visitorOf(headers);
    } catch {
        return null;
    }
}

function timesOf(said: string): string[] {
    const times = read<{ items: SpanReport[] }>(said, { items: [] });
    const items = times.items
        .slice(0, MOST_SPANS)
        .map((span) => cleanSpan(span, CHOICES.hasWords));
    const about = {
        content_type: 'application/vnd.sentry.items.span.v2+json',
        item_count: items.length,
        type: 'span',
    };
    return [JSON.stringify(about), JSON.stringify({ ...times, items })];
}

async function cleanLines(body: string, sender: Sender): Promise<string[]> {
    const [head = '', ...lines] = body.split('\n', 1 + 2 * MOST_ITEMS);
    const kept: string[] = [];
    let hasTimes = false;
    for (let place = 0; place + 1 < lines.length; place += 2) {
        const [about = '', said = ''] = lines.slice(place, place + 2);
        const { type } = read<{ type?: unknown }>(about, {});
        if (type === 'span' && !hasTimes) {
            hasTimes = true;
            kept.push(...timesOf(said));
        }
        if (type === 'event' && sender.hasRoom(sender.address ?? '')) {
            const report = read<ErrorReport>(said, { type: undefined });
            const id = await knownVisitor(sender);
            const user = {
                ...(id !== null && { id }),
                ...(sender.address !== null && { ip_address: sender.address }),
            };
            kept.push(
                JSON.stringify({ type }),
                JSON.stringify({ ...cleanReport(report, CHOICES), user }),
            );
        }
    }
    return kept.length === 0 ? [] : [head, ...kept];
}

function isRecording(body: ArrayBuffer): boolean {
    const [, about = ''] = new TextDecoder().decode(body).split('\n', 2);
    return about.startsWith('{"type":"replay_event"');
}

async function passOn(
    { headers, url }: Request,
    body: ArrayBuffer | string,
): Promise<Response> {
    const { handleTunnelRequestIfMatched } = await import('@sentry/nextjs');
    const picked = pick(headers, PASSED_ON);
    picked.set('content-length', String(new Blob([body]).size));
    const taken = await handleTunnelRequestIfMatched(
        new Request(url, { body, headers: picked, method: 'POST' }),
    );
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

export function takeReports({
    hasRecordings = false,
    visitorOf = () => Promise.resolve(null),
}: Door = {}): (request: Request) => Promise<Response> {
    const hasRoom = limitOf(REPORTS_A_MINUTE);
    const hasRoomForError = limitOf(ERRORS_A_DAY);

    async function take(
        request: Request,
        address: null | string,
    ): Promise<Response> {
        const { headers } = request;
        const body = await request.arrayBuffer();
        if (hasRecordings && isRecording(body)) {
            return passOn(request, body);
        }
        if (body.byteLength > MOST_BYTES) {
            return answer(Status.TooLarge);
        }
        let lines: string[];
        try {
            lines = await cleanLines(new TextDecoder().decode(body), {
                address,
                hasRoom: hasRoomForError,
                headers,
                visitorOf,
            });
        } catch {
            return answer(Status.Invalid);
        }
        return lines.length === 0
            ? answer(Status.NoContent)
            : passOn(request, lines.join('\n'));
    }

    return async (request) => {
        if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
            return answer(Status.NotFound);
        }
        const bytes = Number(request.headers.get('content-length'));
        if (bytes === 0) {
            return answer(Status.NoLength);
        }
        if (bytes > (hasRecordings ? MOST_BYTES_OF_RECORDING : MOST_BYTES)) {
            return answer(Status.TooLarge);
        }
        const address = visitorAddress(request.headers.get('x-forwarded-for'));
        if (!hasRoom(address ?? '')) {
            return answer(Status.TooMany, COME_BACK);
        }
        return Promise.race([take(request, address), tooSlow()]);
    };
}

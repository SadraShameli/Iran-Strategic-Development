import { CHOICES } from './choices.ts';
import {
    BROWSER,
    cleanReport,
    cleanSpan,
    cleanTypedAddress,
    limitOf,
} from './scrub.ts';

type ErrorReport = Parameters<typeof cleanReport>[0];
type SpanReport = Parameters<typeof cleanSpan>[0];
type HasRoom = ReturnType<typeof limitOf>;

interface Door {
    readonly addressOf?: (headers: Headers) => null | string;
    readonly hasRecordings?: boolean;
    readonly visitorOf?: (headers: Headers) => Promise<null | string>;
}

interface Sender {
    readonly address: null | string;
    readonly hasRoomForErrors: HasRoom;
    readonly hasRoomForTimes: HasRoom;
    readonly headers: Headers;
    readonly own: OwnSite;
    readonly visitorOf: NonNullable<Door['visitorOf']>;
}

interface OwnSite {
    readonly environment?: string | undefined;
    readonly release?: string | undefined;
}

interface Claim {
    user?: { id?: unknown };
}

const MOST_BYTES = 200_000;
const MOST_BYTES_OF_RECORDING = 1024 ** 2;
const MOST_ITEMS = 10;
const MOST_SPANS = 100;
const LONGEST_WAIT_MS = 5000;
const MOST_WAITING = 20;
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const POSTS_A_MINUTE = {
    inAll: 300,
    ofOne: 30,
    what: 'reports of browsers in a minute',
    withinMs: MINUTE_MS,
};
const ERRORS_A_DAY = {
    inAll: 500,
    ofOne: 50,
    what: 'errors of browsers in a day',
    withinMs: DAY_MS,
};
const TIMES_A_DAY = {
    inAll: 5000,
    ofOne: 500,
    what: 'page times of browsers in a day',
    withinMs: DAY_MS,
};
const Status = {
    Forbidden: 403,
    Invalid: 400,
    NoContent: 204,
    NotFound: 404,
    NoLength: 411,
    TooLarge: 413,
    TooMany: 429,
    TooSlow: 504,
} as const;
const OWN_SITE = 'same-origin';
const OWN_CODE = '/_next/static/';
const TOLD_BY_SERVER = 'TRPCClientError';
const VERSION = /^[\w.+-]{1,64}$/;
const LINE_END = 10;
const PASSED_ON = ['origin', 'user-agent'] as const;
const PASSED_BACK = ['retry-after', 'x-sentry-rate-limits'] as const;
const COME_BACK = new Headers({ 'retry-after': String(MINUTE_MS / 1000) });

function answer(status: number, headers?: Headers): Response {
    return new Response(null, { ...(headers && { headers }), status });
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

function isFromOwnPage(headers: Headers): boolean {
    const origin = headers.get('origin') ?? '';
    return (
        URL.canParse(origin) &&
        new URL(origin).host === headers.get('host') &&
        (headers.get('sec-fetch-site') ?? OWN_SITE) === OWN_SITE
    );
}

function senderOf(address: null | string): string {
    const [start = ''] = (address ?? '').split('::');
    return start.split(':').slice(0, 4).join(':');
}

async function openSentry() {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
        return null;
    }
    return import('@sentry/nextjs');
}

async function personOf(
    { user }: Claim,
    { address, headers, visitorOf }: Sender,
): Promise<{ id?: string; ip_address?: string }> {
    let visitor: null | string;
    try {
        visitor = await visitorOf(headers);
    } catch {
        visitor = null;
    }
    const isForVisitor = user?.id === undefined || user.id === visitor;
    return {
        ...(visitor !== null && isForVisitor && { id: visitor }),
        ...(address !== null && { ip_address: address }),
    };
}

function pageOf(headers: Headers): string {
    return URL.parse(headers.get('referer') ?? '')?.pathname ?? '';
}

function versionOf(claimed: unknown, { release }: OwnSite): string | undefined {
    return typeof claimed === 'string' && VERSION.test(claimed)
        ? claimed
        : release;
}

function isOurs({ exception }: ErrorReport): boolean {
    const failures = exception?.values ?? [];
    return (
        failures.every(({ type }) => type !== TOLD_BY_SERVER) &&
        failures.some(({ stacktrace }) =>
            stacktrace?.frames?.some(({ filename }) =>
                filename?.includes(OWN_CODE),
            ),
        )
    );
}

function cleanTimes(said: string, own: OwnSite): string[] {
    const { items } = read<{ items: SpanReport[] }>(said, { items: [] });
    const text = (value: string) => ({ type: 'string', value });
    const times = items.slice(0, MOST_SPANS).map((span) => {
        const clean = cleanSpan(span, CHOICES);
        return {
            ...clean,
            attributes: {
                ...clean.attributes,
                program: text(BROWSER),
                ...(own.environment && {
                    'sentry.environment': text(own.environment),
                }),
            },
        };
    });
    const about = {
        content_type: 'application/vnd.sentry.items.span.v2+json',
        item_count: times.length,
        type: 'span',
    };
    const settings = { infer_ip: 'never', infer_user_agent: 'never' };
    return [
        JSON.stringify(about),
        JSON.stringify({ ingest_settings: settings, items: times, version: 2 }),
    ];
}

async function cleanError(said: string, sender: Sender): Promise<string[]> {
    const report = read<ErrorReport>(said, { type: undefined });
    const clean = cleanReport(report, CHOICES);
    if (!isOurs(clean) || !sender.hasRoomForErrors(senderOf(sender.address))) {
        return [];
    }
    const page = pageOf(sender.headers);
    const door = cleanTypedAddress(page, CHOICES.addressWords);
    return [
        '{"type":"event"}',
        JSON.stringify({
            ...clean,
            ...(report.transaction === page && { transaction: door }),
            environment: sender.own.environment,
            release: versionOf(report.release, sender.own),
            tags: {
                ...clean.tags,
                door,
                program: BROWSER,
            },
            user: await personOf(report, sender),
        }),
    ];
}

async function cleanLines(body: string, sender: Sender): Promise<string> {
    const [head = '', ...lines] = body.split('\n', 1 + 2 * MOST_ITEMS);
    const kept: string[] = [];
    let hasTimes = false;
    for (let place = 0; place + 1 < lines.length; place += 2) {
        const [about = '', said = ''] = lines.slice(place, place + 2);
        const { type } = read<{ type?: unknown }>(about, {});
        if (type === 'event') {
            kept.push(...(await cleanError(said, sender)));
        }
        if (
            type === 'span' &&
            !hasTimes &&
            sender.hasRoomForTimes(senderOf(sender.address))
        ) {
            hasTimes = true;
            kept.push(...cleanTimes(said, sender.own));
        }
    }
    return kept.length === 0 ? '' : [head, ...kept].join('\n');
}

function isRecording(body: ArrayBuffer): boolean {
    const [, about = ''] = new TextDecoder().decode(body).split('\n', 2);
    return about.startsWith('{"type":"replay_event"');
}

async function cleanRecording(
    body: ArrayBuffer,
    sender: Sender,
): Promise<Blob | null> {
    const bytes = new Uint8Array(body);
    let end = -1;
    for (let line = 0; line < 4; line += 1) {
        end = bytes.indexOf(LINE_END, end + 1);
        if (end === -1) {
            return null;
        }
    }
    const [head = '', about = '', said = '', aboutData = ''] = new TextDecoder()
        .decode(bytes.subarray(0, end))
        .split('\n');
    const data = bytes.subarray(end + 1);
    const { length, type } = read<{ length?: unknown; type?: unknown }>(
        aboutData,
        {},
    );
    if (type !== 'replay_recording' || length !== data.length) {
        return null;
    }
    const recording = read<Claim>(said, {});
    const person = await personOf(recording, sender);
    const start = [
        head,
        about,
        JSON.stringify({ ...recording, user: person }),
        aboutData,
        '',
    ];
    return new Blob([start.join('\n'), data]);
}

async function passOn(
    { headers, url }: Request,
    body: Blob | string,
    waiting: { count: number },
): Promise<Response> {
    const sentry = await openSentry();
    const picked = pick(headers, PASSED_ON);
    picked.set('content-length', String(new Blob([body]).size));
    if (waiting.count >= MOST_WAITING) {
        return answer(Status.TooMany, COME_BACK);
    }
    waiting.count += 1;
    try {
        const taken = await sentry?.handleTunnelRequestIfMatched(
            new Request(url, { body, headers: picked, method: 'POST' }),
        );
        if (taken === undefined) {
            return answer(Status.NotFound);
        }
        await taken.body?.cancel();
        return answer(taken.status, pick(taken.headers, PASSED_BACK));
    } finally {
        waiting.count -= 1;
    }
}

async function tooSlow(): Promise<Response> {
    await new Promise((resolve) => {
        setTimeout(resolve, LONGEST_WAIT_MS).unref();
    });
    return answer(Status.TooSlow);
}

export function takeReports({
    addressOf = () => null,
    hasRecordings = false,
    visitorOf = () => Promise.resolve(null),
}: Door = {}): (request: Request) => Promise<Response> {
    const hasRoom = limitOf(POSTS_A_MINUTE);
    const hasRoomForErrors = limitOf(ERRORS_A_DAY);
    const hasRoomForTimes = limitOf(TIMES_A_DAY);
    const waiting = { count: 0 };

    async function take(
        request: Request,
        address: null | string,
    ): Promise<Response> {
        const { headers } = request;
        const body = await request.arrayBuffer();
        const isRecorded = hasRecordings && isRecording(body);
        if (!isRecorded && body.byteLength > MOST_BYTES) {
            return answer(Status.TooLarge);
        }
        const sentry = await openSentry();
        const sender: Sender = {
            address,
            hasRoomForErrors,
            hasRoomForTimes,
            headers,
            own: sentry?.getClient()?.getOptions() ?? {},
            visitorOf,
        };
        let report: Blob | null | string;
        try {
            report = isRecorded
                ? await cleanRecording(body, sender)
                : await cleanLines(new TextDecoder().decode(body), sender);
        } catch {
            report = null;
        }
        if (report === null) {
            return answer(Status.Invalid);
        }
        return report === ''
            ? answer(Status.NoContent)
            : passOn(request, report, waiting);
    }

    return async (request) => {
        if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
            return answer(Status.NotFound);
        }
        const { headers } = request;
        if (!isFromOwnPage(headers)) {
            return answer(Status.Forbidden);
        }
        const bytes = Number(headers.get('content-length'));
        if (bytes === 0) {
            return answer(Status.NoLength);
        }
        if (bytes > (hasRecordings ? MOST_BYTES_OF_RECORDING : MOST_BYTES)) {
            return answer(Status.TooLarge);
        }
        const address = addressOf(headers);
        if (!hasRoom(senderOf(address))) {
            return answer(Status.TooMany, COME_BACK);
        }
        return Promise.race([take(request, address), tooSlow()]);
    };
}

import type {
    BunOptions,
    ErrorEvent as ErrorReport,
    ExhaustiveDataCollection,
    StackFrame,
} from '@sentry/bun';

type SpanReport = Parameters<NonNullable<BunOptions['beforeSendSpan']>>[0];
type Integration = Extract<
    BunOptions['integrations'],
    readonly unknown[]
>[number];
type Failure = NonNullable<
    NonNullable<ErrorReport['exception']>['values']
>[number];
type Person = NonNullable<ErrorReport['user']>;
type Trace = NonNullable<NonNullable<ErrorReport['contexts']>['trace']>;

interface ErrorAround extends Error {
    readonly error?: unknown;
    readonly errors?: unknown;
    readonly suppressed?: unknown;
}

type ReportOptions = Pick<
    BunOptions,
    | 'beforeBreadcrumb'
    | 'beforeSend'
    | 'beforeSendLog'
    | 'beforeSendMetric'
    | 'beforeSendSpan'
    | 'dataCollection'
    | 'dsn'
    | 'initialScope'
    | 'integrations'
    | 'maxBreadcrumbs'
    | 'sendClientReports'
    | 'tracePropagationTargets'
    | 'tracesSampler'
>;

interface Cleaning {
    readonly addressHeader?: string;
    readonly addressWords?: readonly string[];
    readonly hasWords: boolean;
}

interface Limit {
    readonly inAll: number;
    readonly ofOne?: number;
    readonly what: string;
    readonly withinMs: number;
}

interface ErrorTexts {
    readonly message: string;
    readonly stack: string;
}

interface ReportParts extends Cleaning {
    readonly dsn: string;
    readonly errorsAtOnce?: number;
    readonly integrations?: readonly Integration[];
    readonly program: string;
}

export const BROWSER = 'browser';
export const TUNNEL = { path: '/monitoring' } as const;

const SAMPLED_VISITS = 0.1;
const LONGEST_TEXT = 500;
const LONGEST_READ = 700;
const PERHAPS_HALF = 100;
const LONGEST_LINE = 1000;
const MOST_ERRORS = 10;
const MOST_FRAMES = 50;
const MOST_IMAGES = 100;
const HIDDEN = '*';
const FORWARDED = 'x-forwarded-for';
const ERRORS_AT_ONCE = 20;
const AT_ONCE_MS = 10 * 60 * 1000;
const PATTERN_PART =
    /^(?:\*|:[\w*+?]+|\([\w-]+\)|\[{1,2}(?:\.{3})?\w+\]{1,2})$/;
const PATTERN_WORDS = ['api', 'layout', 'page', 'route'] as const;
const PAGE_PATTERN = /\/[[:]/;
const PLAIN_PLACE = /^(?:(?:middleware )?[A-Z]{3,7} )?\/\S*$/;
const PLAIN_CODE = /^[A-Z\d_]{2,50}$/;
const PLAIN_NAME = /^[\w$]{4,60}$/;
const BARE_FIRST_LINE = /^[\w$.]*(?:\n|$)/;
const WRITES_AT = /^\s*at /m.test(new Error('stack').stack ?? '');
const PLACE = WRITES_AT ? /^\s*at .+:\d+:\d+\)?$/ : /^\S+:\d+:\d+$/;
const CODE_FILE =
    /^(?:native|node:[\w/]+|\/\$bunfs\/[\w./-]+|[\w./@:~$()[\]%+-]+\.[cm]?[jt]sx?)$/;
const CODE_NAME =
    /^(?:(?:async|get|new|set|static) )*[\w$.<>#?/*[\]-]+(?: \[as [\w$.<>#]+\])?$/;
const NO_NAME = '?';

const COLLECT_NOTHING = {
    cookies: false,
    databaseQueryData: false,
    frameContextLines: 0,
    genAI: { inputs: false, outputs: false },
    graphQL: { document: false, variables: false },
    httpBodies: [],
    httpHeaders: { request: false, response: false },
    mcp: { inputs: false, outputs: false },
    queues: false,
    stackFrameVariables: false,
    urlQueryParams: false,
    userInfo: false,
} satisfies ExhaustiveDataCollection;

const DATA_FIELDS = [
    'detail',
    'input',
    'issues',
    'parameters',
    'params',
    'query',
] as const;

const LEFT_OUT = ['Breadcrumbs', 'BrowserSession'] as const;
const LEFT_OUT_ON_SERVER = ['Dedupe', 'Modules', 'ProcessSession'] as const;

const KEPT_TAGS = [
    'code',
    'door',
    'program',
    'replayId',
    'request',
    'tag',
    'times',
    'trpc_path',
    'trpc_type',
] as const;

const KEPT_ATTRIBUTES: ReadonlySet<string> = new Set([
    'browser.web_vital.cls.value',
    'browser.web_vital.inp.value',
    'browser.web_vital.lcp.value',
    'db.operation.name',
    'db.system.name',
    'http.request.method',
    'http.response.status_code',
    'program',
    'sentry.environment',
    'sentry.op',
    'sentry.origin',
    'sentry.release',
    'sentry.sample_rate',
    'sentry.sdk.name',
    'sentry.sdk.version',
    'sentry.segment.id',
    'sentry.segment.name.source',
    'sentry.trace_lifecycle',
]);

const PERSONAL_FIELD =
    '(?:(?:first|last|full|customer|voor|achter)?[ _]?na(?:me|am)|address(?:_[12])?|adres|street|straat|city|plaats|postcode|postal_code|phone|telefoon|telefoonnummer|e-?mail|password|wachtwoord|token|secret)';
const PERSONAL_VALUE = new RegExp(
    `\\b(${PERSONAL_FIELD})(["']?\\s*[:=]\\s*)(?:"[^"\\n]*"|'[^'\\n]*'|[^,;}\\n]+)`,
    'gi',
);
const LINK = /(?<![^\s"'<>])[^\s"'<>]*:\/\/[^\s"'<>]+/g;
const STREET =
    /(?<!@[\w.-]{0,64})[\p{L}'-]{0,40}(?:straat|laan|weg|plein|kade|gracht|singel|dijk|hof|pad)\s+\d+(?:\s?[a-z]\b)?/giu;
const PATH_WITH_KEY =
    /(?<![^\s"'<>?#])[^\s"'<>?#/]*\/[^\s"'<>?#]*[?#][^\s"'<>]*/g;
const PATH_IN_PLACE = /\/.*$/s;
const OTHER_SCRIPT =
    /[^\P{L}\p{Script=Latin}](?:[\p{M}\p{N}\p{Zs}\u200C]*[^\P{L}\p{Script=Latin}])*\p{M}*/gu;
const OTHER_DIGITS = /[^\P{Nd}0-9]+/gu;

const TRACE_WITHOUT_ADDRESS: Integration = {
    name: 'TraceWithoutAddress',
    setup: (client) => {
        client.on('createDsc', (trace) => {
            delete trace.transaction;
        });
    },
};

const ONLY_PLACES_IN_CODE: Integration = {
    name: 'OnlyPlacesInCode',
    preprocessEvent: (report, hint, client) => {
        const { stackParser } = client.getOptions();
        const places = new Set(
            [hint?.originalException, hint?.syntheticException]
                .flatMap((thrown) => placesOf(thrown))
                .flatMap((line) => stackParser(line))
                .map((frame) => JSON.stringify(frame)),
        );
        for (const { stacktrace } of report.exception?.values ?? []) {
            if (stacktrace?.frames) {
                stacktrace.frames = stacktrace.frames.filter((frame) =>
                    places.has(JSON.stringify(frame)),
                );
            }
        }
    },
};

export function limitOf({
    inAll,
    ofOne = inAll,
    what,
    withinMs,
}: Limit): (who?: string) => boolean {
    const counts = new Map<string, number>();
    const window = { count: 0, endsAt: 0, isFull: false };
    return (who = '') => {
        const now = Date.now();
        if (now >= window.endsAt) {
            counts.clear();
            Object.assign(window, {
                count: 0,
                endsAt: now + withinMs,
                isFull: false,
            });
        }
        if (window.count >= inAll) {
            if (!window.isFull) {
                console.warn(
                    `More than ${String(inAll)} ${what}: Sentry gets no more for now.`,
                );
            }
            window.isFull = true;
            return false;
        }
        const own = counts.get(who) ?? 0;
        if (own >= ofOne) {
            return false;
        }
        counts.set(who, own + 1);
        window.count += 1;
        return true;
    };
}

export function reportOptions({
    dsn,
    errorsAtOnce = ERRORS_AT_ONCE,
    integrations = [],
    program,
    ...cleaning
}: ReportParts): ReportOptions {
    const { hasWords } = cleaning;
    const hasRoom = limitOf({
        inAll: errorsAtOnce,
        what: 'errors in ten minutes',
        withinMs: AT_ONCE_MS,
    });
    const leftOut = new Set<string>(
        program === BROWSER ? LEFT_OUT : LEFT_OUT_ON_SERVER,
    );
    return {
        beforeBreadcrumb: () => null,
        beforeSend: (report, hint) => {
            if (!hasRoom()) {
                return null;
            }
            hint.attachments = [];
            const { originalException: thrown } = hint;
            const code = codeOf(thrown);
            return cleanReport(
                { ...report, tags: { ...report.tags, ...(code && { code }) } },
                { ...cleaning, hasWords: hasWords && !holdsData(thrown) },
            );
        },
        beforeSendLog: () => null,
        beforeSendMetric: () => null,
        beforeSendSpan: (span) => cleanSpan(span, cleaning),
        dataCollection: COLLECT_NOTHING,
        dsn,
        initialScope: { attributes: { program }, tags: { program } },
        integrations: (defaults) => [
            ...defaults.filter(({ name }) => !leftOut.has(name)),
            ONLY_PLACES_IN_CODE,
            TRACE_WITHOUT_ADDRESS,
            ...integrations,
        ],
        maxBreadcrumbs: 0,
        sendClientReports: false,
        tracePropagationTargets: [],
        tracesSampler: () => Number(Math.random() < SAMPLED_VISITS),
    };
}

export function withAbsoluteFilename(frame: StackFrame): StackFrame {
    const { filename } = frame;
    return filename === undefined
        ? frame
        : { ...frame, filename: filename.replace(/^\.\//, 'app:///') };
}

export function cleanReport(
    report: ErrorReport,
    cleaning: Cleaning,
): ErrorReport {
    const { addressHeader = FORWARDED, addressWords, hasWords } = cleaning;
    const {
        debug_meta: meta,
        exception,
        logentry,
        message,
        request,
        tags,
        transaction,
    } = report;
    return {
        ...only(report, [
            'environment',
            'event_id',
            'level',
            'platform',
            'release',
            'sdk',
            'timestamp',
        ]),
        ...cleanSampling(report),
        contexts: cleanContexts(report),
        user: cleanPerson(report, addressHeader),
        ...(meta?.images && {
            debug_meta: {
                images: meta.images.slice(0, MOST_IMAGES).flatMap((image) => {
                    if (image.type !== 'sourcemap') {
                        return [];
                    }
                    const { code_file, debug_id, type } = image;
                    const file = codeFile(code_file);
                    return file ? [{ code_file: file, debug_id, type }] : [];
                }),
            },
        }),
        ...(exception?.values && {
            exception: {
                values: exception.values
                    .slice(-MOST_ERRORS)
                    .map((failure) => cleanFailure(failure, cleaning)),
            },
        }),
        ...(hasWords &&
            logentry?.message && {
                logentry: {
                    message: cleanText(logentry.message, addressWords),
                },
            }),
        ...(hasWords &&
            message && { message: cleanText(message, addressWords) }),
        ...(request && {
            request: {
                ...only(request, ['method']),
                ...(hasWords &&
                    request.url && {
                        url: cleanAddress(request.url, addressWords),
                    }),
            },
        }),
        ...(tags && { tags: only(tags, KEPT_TAGS) }),
        ...(transaction && {
            transaction: cleanPlace(transaction, cleaning),
        }),
        type: undefined,
    };
}

export function cleanSpan(span: SpanReport, cleaning: Cleaning): SpanReport {
    const op = span.attributes['sentry.op'];
    const isQuestion = typeof op === 'string' && op.startsWith('db');
    return {
        ...only(span, [
            'end_timestamp',
            'is_segment',
            'parent_span_id',
            'span_id',
            'start_timestamp',
            'status',
            'trace_id',
        ]),
        attributes: Object.fromEntries(
            Object.entries(span.attributes).filter(([name]) =>
                KEPT_ATTRIBUTES.has(name),
            ),
        ),
        name: isQuestion ? op : cleanPlace(span.name, cleaning),
    };
}

export function cleanAddress(
    address: string,
    words: readonly string[] = [],
): string {
    const known = new Set<string>([...PATTERN_WORDS, ...words]);
    return keepParts(
        address,
        (part) => PATTERN_PART.test(part) || known.has(part),
    );
}

export function cleanTypedAddress(
    address: string,
    words: readonly string[] = [],
): string {
    return keepParts(address, (part) => words.includes(part));
}

function keepParts(address: string, isKept: (part: string) => boolean): string {
    const path = address
        .replace(/^[a-z][a-z\d+.-]*:\/\/[^/?#]*/i, '')
        .replace(/[?#].*$/s, '');
    const clean = path
        .split('/')
        .map((part) => (part === '' || isKept(part) ? part : HIDDEN))
        .join('/');
    return clean === '' ? '/' : clean;
}

export function codeOf(thrown: unknown): string | undefined {
    return errorsIn(thrown)
        .toReversed()
        .map((error) => ('code' in error ? String(error.code) : ''))
        .find((code) => PLAIN_CODE.test(code));
}

export function holdsData(thrown: unknown): boolean {
    return errorsIn(thrown).some((error) =>
        DATA_FIELDS.some((field) => field in error),
    );
}

export function placesOf(thrown: unknown): string[] {
    const errors = errorsIn(thrown).map(textsOf);
    const said = new Set(
        errors
            .flatMap(({ message }) => message.split('\n'))
            .map((line) => line.trim()),
    );
    return errors
        .filter(hasOwnWords)
        .flatMap(({ stack }) => stack.split('\n'))
        .filter(
            (line) =>
                line.length <= LONGEST_LINE &&
                PLACE.test(line) &&
                !said.has(line.trim()),
        );
}

export function visitorAddress(forwarded?: null | string): null | string {
    const address = forwarded?.split(',').at(-1)?.trim() ?? '';
    return address === '' ? null : address;
}

export function cleanLogLine(line: string): string {
    return line
        .replace(LINK, withoutSecrets)
        .replace(PATH_WITH_KEY, withoutSecrets);
}

export function cleanText(text: string, words?: readonly string[]): string {
    const clean = hideInText(
        text
            .slice(0, LONGEST_READ)
            .replace(STREET, '[address]')
            .replace(LINK, (link) => cleanAddress(link, words))
            .replace(PATH_WITH_KEY, (path) => cleanAddress(path, words)),
    );
    const whole =
        text.length > LONGEST_READ ? clean.slice(0, -PERHAPS_HALF) : clean;
    return whole.slice(0, LONGEST_TEXT);
}

function errorsIn(thrown: unknown, known = new Set<unknown>()): Error[] {
    if (!(thrown instanceof Error) || known.has(thrown)) {
        return [];
    }
    known.add(thrown);
    const { cause, error, errors, suppressed }: ErrorAround = thrown;
    const several: readonly unknown[] = Array.isArray(errors) ? errors : [];
    return [
        thrown,
        ...[cause, error, suppressed, ...several].flatMap((other) =>
            errorsIn(other, known),
        ),
    ];
}

function textsOf({
    message,
    stack,
}: {
    readonly message?: unknown;
    readonly stack?: unknown;
}): ErrorTexts {
    return { message: String(message), stack: String(stack) };
}

function hasOwnWords({ message, stack }: ErrorTexts): boolean {
    return (
        !WRITES_AT ||
        BARE_FIRST_LINE.test(stack) ||
        (message !== '' && stack.includes(message))
    );
}

function hideInText(text: string): string {
    return text
        .replace(/^\s*\{\s*".*$/s, '[values]')
        .replace(/\nparams: .*$/s, '')
        .replaceAll(/\b(?:set-)?cookie\b["']?\s*[:=][^\n]*/gi, '[cookie]')
        .replaceAll(/\bauthorization\b["']?\s*[:=][^\n]*/gi, '[key]')
        .replaceAll(/\b(?:bearer|basic)\s+[\w.~+/=-]{8,}/gi, '[key]')
        .replaceAll(
            /\b(?:select\b.+?\bfrom\b|insert\s+into\b|update\s+\S+\s+set\b|delete\s+from\b).*?(?=\s-\s|$)/gis,
            '[question]',
        )
        .replaceAll(/\)=\([^)]*\)/g, ')=([value])')
        .replaceAll(
            /[\w.!#$%&'*+/=?^`{|}~-]{1,64}(?:@|%40)[\w-]+(?:\.[\w-]+)+(?:(?:@|%40)[\w.-]+)*/g,
            '[email]',
        )
        .replaceAll(PERSONAL_VALUE, '$1$2[hidden]')
        .replaceAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]')
        .replaceAll(
            /(?<![\w:])(?=[\da-f:]*\d)(?:[\da-f]{1,4}:){3,7}[\da-f]{0,4}(?![\w:])|(?<![\w:])(?:[\da-f]{1,4}:)+:(?:[\da-f]{1,4}(?::[\da-f]{1,4})*)?(?![\w:])/gi,
            '[ip]',
        )
        .replaceAll(
            /\b(?:[A-Z]{2}\d{2}(?:[\s.-]?[A-Z\d]{4}){2,7}(?:[\s.-]?[A-Z\d]{1,3})?|[a-z]{2}\d{2}[a-z\d]{4}\d{6,24})\b/g,
            '[account]',
        )
        .replaceAll(/(?<![\w-])(?=[\w-]*\d)[\w-]{20,}(?:\.[\w-]+)*/g, '[key]')
        .replaceAll(/(?:\+|\b)\d(?:[\s().-]{0,2}\d){5,}\b/g, '[number]')
        .replaceAll(/\b[1-9]\d{3}\s?[A-Z]{2}\b/g, '[postcode]')
        .replaceAll(
            /(?<!\p{L})\p{Lu}[\p{Ll}'-]+(?:\s+(?:van|von|de|der|den|het|ten|ter|te|el|al|bin))*\s+\p{Lu}[\p{Ll}'-]+(?:\s+\p{Lu}[\p{Ll}'-]+)*(?!\p{L})/gu,
            '[name]',
        )
        .replaceAll(/(["'“‘])\p{Lu}[\p{L} .'-]*(["'”’])/gu, '$1[name]$2')
        .replaceAll(OTHER_SCRIPT, '[text]')
        .replaceAll(OTHER_DIGITS, '[number]');
}

function cleanPlace(
    place: string,
    { addressWords, hasWords }: Cleaning,
): string {
    const isKnown = PAGE_PATTERN.test(place) || PLAIN_PLACE.test(place);
    return hasWords || isKnown
        ? cleanText(
              place.replace(PATH_IN_PLACE, (path) =>
                  cleanAddress(path, addressWords),
              ),
              addressWords,
          )
        : HIDDEN;
}

function withoutSecrets(address: string): string {
    return address
        .replaceAll(/:\/\/[^/?#@]*@/g, '://')
        .replace(/[?#].*$/s, `?${HIDDEN}`);
}

function withoutSearch(file: string): string {
    return file.replace(/[?#].*$/s, '');
}

function only<Report extends object, Name extends keyof Report>(
    report: Report,
    names: readonly Name[],
): Pick<Report, Name> {
    const wanted = new Set<PropertyKey>(names);
    const kept = { ...report };
    for (const name of Reflect.ownKeys(kept)) {
        if (!wanted.has(name)) {
            Reflect.deleteProperty(kept, name);
        }
    }
    return kept;
}

function codeFile(file = ''): string | undefined {
    const clean = withoutSearch(file);
    return CODE_FILE.test(clean) ? clean : undefined;
}

function cleanFrame(frame: StackFrame): StackFrame[] {
    const { abs_path, filename, function: name = NO_NAME } = frame;
    const file = codeFile(filename);
    if (file === undefined) {
        return [];
    }
    const path = codeFile(abs_path);
    return [
        {
            ...only(frame, [
                'colno',
                'debug_id',
                'in_app',
                'lineno',
                'platform',
            ]),
            ...(path && { abs_path: path }),
            filename: file,
            function: CODE_NAME.test(name) ? name : NO_NAME,
        },
    ];
}

function cleanFailure(
    { mechanism, stacktrace, type, value }: Failure,
    { addressWords, hasWords }: Cleaning,
): Failure {
    return {
        ...(mechanism && {
            mechanism: only(mechanism, [
                'exception_id',
                'handled',
                'is_exception_group',
                'parent_id',
                'type',
            ]),
        }),
        ...(stacktrace?.frames && {
            stacktrace: {
                frames: stacktrace.frames
                    .slice(-MOST_FRAMES)
                    .flatMap(cleanFrame),
            },
        }),
        ...(type && { type: PLAIN_NAME.test(type) ? type : 'Error' }),
        ...(hasWords && value && { value: cleanText(value, addressWords) }),
    };
}

function cleanPerson(
    { sdkProcessingMetadata, user }: ErrorReport,
    addressHeader: string,
): Person {
    const { headers = {} } = sdkProcessingMetadata?.normalizedRequest ?? {};
    const address = visitorAddress(headers[addressHeader]);
    return {
        ...(user?.id !== undefined && { id: user.id }),
        ...(address !== null && { ip_address: address }),
    };
}

function cleanContexts({
    contexts = {},
}: ErrorReport): NonNullable<ErrorReport['contexts']> {
    const { runtime, trace } = contexts;
    return {
        ...(runtime && { runtime: only(runtime, ['name', 'version']) }),
        ...(trace && { trace: cleanTrace(trace) }),
    };
}

function cleanTrace({
    op,
    origin,
    parent_span_id,
    span_id,
    status,
    trace_id,
}: Trace): Trace {
    return {
        ...(op && { op }),
        ...(origin && { origin }),
        ...(parent_span_id && { parent_span_id }),
        ...(status && { status }),
        span_id,
        trace_id,
    };
}

function cleanSampling({ sdkProcessingMetadata }: ErrorReport) {
    const sampling = sdkProcessingMetadata?.dynamicSamplingContext;
    if (!sampling) {
        return {};
    }
    const dynamicSamplingContext = { ...sampling };
    delete dynamicSamplingContext.transaction;
    return { sdkProcessingMetadata: { dynamicSamplingContext } };
}

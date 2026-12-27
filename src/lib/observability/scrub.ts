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
    | 'tracesSampleRate'
>;

interface Cleaning {
    readonly addressHeader?: string;
    readonly hasWords: boolean;
}

interface ReportParts extends Cleaning {
    readonly dsn: string;
    readonly integrations?: readonly Integration[];
    readonly program: string;
}

export const BROWSER = 'browser';
export const TUNNEL = { path: '/monitoring' } as const;

const TRACES_SAMPLE_RATE = 0.1;
const LONGEST_TEXT = 1000;
const LONGEST_PART = 30;
const HIDDEN = '*';
const FORWARDED = 'x-forwarded-for';
const VERSION = /^v\d$/;
const PRIVATE_PART = /[\d@%]/;
const PAGE_PATTERN = /\/[[:]/;
const PLAIN_CODE = /^[A-Z\d_]{2,50}$/;
const SHORTENED_NAME = /^[\w$]{1,3}$/;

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
const LINK = /\b[a-z][a-z\d+.-]*:\/\/[^\s"'<>]+/gi;
const PATH_WITH_KEY = /(?<![\w/])\/[^\s"'<>?#]*[?#][^\s"'<>]*/g;
const PATH_IN_PLACE = /(?<!\S)\/\S*/g;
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

export function reportOptions({
    addressHeader = FORWARDED,
    dsn,
    hasWords,
    integrations = [],
    program,
}: ReportParts): ReportOptions {
    const leftOut = new Set<string>(
        program === BROWSER ? LEFT_OUT : LEFT_OUT_ON_SERVER,
    );
    return {
        beforeBreadcrumb: () => null,
        beforeSend: (report, hint) => {
            hint.attachments = [];
            const { originalException: thrown } = hint;
            const code = codeOf(thrown);
            return cleanReport(
                { ...report, tags: { ...report.tags, ...(code && { code }) } },
                { addressHeader, hasWords: hasWords && !holdsData(thrown) },
            );
        },
        beforeSendLog: () => null,
        beforeSendMetric: () => null,
        beforeSendSpan: (span) => cleanSpan(span, hasWords),
        dataCollection: COLLECT_NOTHING,
        dsn,
        initialScope: { attributes: { program }, tags: { program } },
        integrations: (defaults) => [
            ...defaults.filter(({ name }) => !leftOut.has(name)),
            TRACE_WITHOUT_ADDRESS,
            ...integrations,
        ],
        maxBreadcrumbs: 0,
        sendClientReports: false,
        tracesSampleRate: TRACES_SAMPLE_RATE,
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
    { addressHeader = FORWARDED, hasWords }: Cleaning,
): ErrorReport {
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
                images: meta.images.map((image) =>
                    image.type === 'sourcemap'
                        ? {
                              ...image,
                              code_file: withoutSearch(image.code_file),
                          }
                        : image,
                ),
            },
        }),
        ...(exception?.values && {
            exception: {
                values: exception.values.map((failure) =>
                    cleanFailure(failure, hasWords),
                ),
            },
        }),
        ...(hasWords &&
            logentry?.message && {
                logentry: { message: cleanText(logentry.message) },
            }),
        ...(hasWords && message && { message: cleanText(message) }),
        ...(request && {
            request: {
                ...only(request, ['method']),
                ...(hasWords &&
                    request.url && { url: cleanAddress(request.url) }),
            },
        }),
        ...(tags && { tags: only(tags, KEPT_TAGS) }),
        ...(transaction && {
            transaction: cleanPlace(transaction, hasWords),
        }),
        type: undefined,
    };
}

export function cleanSpan(span: SpanReport, hasWords: boolean): SpanReport {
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
        name: isQuestion ? op : cleanPlace(span.name, hasWords),
    };
}

export function cleanAddress(address: string): string {
    const path = address
        .replace(/^[a-z][a-z\d+.-]*:\/\/[^/?#]*/i, '')
        .replace(/[?#].*$/s, '');
    const clean = path
        .split('/')
        .map((part) => (isPrivatePart(part) ? HIDDEN : part))
        .join('/');
    return clean === '' ? '/' : clean;
}

export function codeOf(thrown: unknown): string | undefined {
    return chainOf(thrown)
        .toReversed()
        .map((error) => ('code' in error ? String(error.code) : ''))
        .find((code) => PLAIN_CODE.test(code));
}

export function holdsData(thrown: unknown): boolean {
    return chainOf(thrown).some((error) =>
        DATA_FIELDS.some((field) => field in error),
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

export function cleanText(text: string): string {
    const withoutLinks = text
        .slice(0, 4 * LONGEST_TEXT)
        .replace(LINK, (link) => cleanAddress(link))
        .replace(PATH_WITH_KEY, (path) => cleanAddress(path));
    return hideInText(withoutLinks).slice(0, LONGEST_TEXT);
}

function chainOf(thrown: unknown): Error[] {
    const chain: Error[] = [];
    let error = thrown;
    while (error instanceof Error && !chain.includes(error)) {
        chain.push(error);
        error = error.cause;
    }
    return chain;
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
            /[\w.!#$%&'*+/=?^`{|}~-]+(?:@|%40)[\w-]+(?:\.[\w-]+)+/g,
            '[email]',
        )
        .replaceAll(PERSONAL_VALUE, '$1$2[hidden]')
        .replaceAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]')
        .replaceAll(
            /(?<![\w:])(?=[\da-f:]*\d)(?:[\da-f]{1,4}:){3,7}[\da-f]{0,4}(?![\w:])|(?<![\w:])(?:[\da-f]{1,4}:)+:(?:[\da-f]{1,4}(?::[\da-f]{1,4})*)?(?![\w:])/gi,
            '[ip]',
        )
        .replaceAll(/\b(?=[\w-]*\d)[\w-]{20,}(?:\.[\w-]+)*/g, '[key]')
        .replaceAll(/(?:\+|\b)\d(?:[\s().-]{0,2}\d){5,}\b/g, '[number]')
        .replaceAll(/\b[1-9]\d{3}\s?[A-Z]{2}\b/g, '[postcode]')
        .replaceAll(
            /\b[\p{L}'-]*(?:straat|laan|weg|plein|kade|gracht|singel|dijk|hof|pad)\s+\d+\s?[a-z]?\b/giu,
            '[address]',
        )
        .replaceAll(
            /(?<!\p{L})\p{Lu}[\p{Ll}'-]+(?:\s+(?:van|von|de|der|den|het|ten|ter|te|el|al|bin))*\s+\p{Lu}[\p{Ll}'-]+(?:\s+\p{Lu}[\p{Ll}'-]+)*(?!\p{L})/gu,
            '[name]',
        )
        .replaceAll(/(["'“‘])\p{Lu}[\p{L} .'-]*(["'”’])/gu, '$1[name]$2')
        .replaceAll(OTHER_SCRIPT, '[text]')
        .replaceAll(OTHER_DIGITS, '[number]');
}

function cleanPlace(place: string, hasWords: boolean): string {
    return hasWords || PAGE_PATTERN.test(place)
        ? cleanText(place.replace(PATH_IN_PLACE, cleanAddress))
        : HIDDEN;
}

function isPrivatePart(part: string): boolean {
    return (
        part.length > LONGEST_PART ||
        (PRIVATE_PART.test(part) && !VERSION.test(part))
    );
}

function withoutSecrets(address: string): string {
    return address
        .replace(/^([a-z][a-z\d+.-]*:\/\/)[^/?#@]*@/i, '$1')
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

function cleanFrame(frame: StackFrame): StackFrame {
    const { abs_path, filename } = frame;
    return {
        ...only(frame, [
            'colno',
            'debug_id',
            'function',
            'in_app',
            'lineno',
            'module',
            'platform',
        ]),
        ...(abs_path && { abs_path: withoutSearch(abs_path) }),
        ...(filename && { filename: withoutSearch(filename) }),
    };
}

function cleanFailure(
    { mechanism, stacktrace, type, value }: Failure,
    hasWords: boolean,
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
            stacktrace: { frames: stacktrace.frames.map(cleanFrame) },
        }),
        ...(type && {
            type: SHORTENED_NAME.test(type) ? 'Error' : cleanText(type),
        }),
        ...(hasWords && value && { value: cleanText(value) }),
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

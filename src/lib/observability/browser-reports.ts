import type * as browserSentry from './browser-sentry.ts';

type BrowserSentry = typeof browserSentry;
type Client = NonNullable<ReturnType<BrowserSentry['getClient']>>;
type OnReady = (client: Client, address: string) => void;

const UncaughtType = {
    Error: 'auto.browser.global_handlers.onerror',
    Rejection: 'auto.browser.global_handlers.onunhandledrejection',
} as const;

interface KeptError {
    readonly thrown: unknown;
    readonly type: (typeof UncaughtType)[keyof typeof UncaughtType];
}

const MOST_KEPT = 20;
const QUIET_WITHIN_MS = 3000;

const kept: KeptError[] = [];
const listening = new AbortController();
const page: {
    address: null | string;
    loading: null | Promise<BrowserSentry | null>;
    onReady: OnReady | undefined;
    sentry: BrowserSentry | null;
    visitor: null | { id: string };
} = {
    address: null,
    loading: null,
    onReady: undefined,
    sentry: null,
    visitor: null,
};

export function nameVisitor(id: null | string): void {
    page.visitor = id === null ? null : { id };
    page.sentry?.setUser(page.visitor);
}

export async function reportRouterTransition(
    ...transition: Parameters<BrowserSentry['captureRouterTransitionStart']>
): Promise<void> {
    [page.address] = transition;
    const sentry = await sentryOrNull();
    sentry?.captureRouterTransitionStart(...transition);
    await sendKept();
}

export async function startBrowserReports(onReady?: OnReady): Promise<void> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
        return;
    }
    page.onReady = onReady;
    const { signal } = listening;
    window.addEventListener(
        'error',
        ({ error, message }: ErrorEvent) => {
            keep({ thrown: error ?? message, type: UncaughtType.Error });
        },
        { signal },
    );
    window.addEventListener(
        'unhandledrejection',
        ({ reason }) => {
            keep({ thrown: reason, type: UncaughtType.Rejection });
        },
        { signal },
    );
    window.addEventListener('online', () => void sendKept(), { signal });
    await quietPage();
    await sendKept();
}

function keep(error: KeptError): void {
    if (kept.length < MOST_KEPT) {
        kept.push(error);
    }
    void sendKept();
}

async function openSentry(): Promise<BrowserSentry | null> {
    if (typeof window === 'undefined' || !process.env.NEXT_PUBLIC_SENTRY_DSN) {
        return null;
    }
    const sentry = await import('./browser-sentry.ts');
    page.sentry = sentry;
    sentry.setUser(page.visitor);
    listening.abort();
    const client = sentry.getClient();
    if (client) {
        page.onReady?.(client, page.address ?? window.location.href);
    }
    return sentry;
}

async function quietPage(): Promise<void> {
    if (document.readyState !== 'complete') {
        await new Promise((resolve) => {
            window.addEventListener('load', resolve, { once: true });
        });
    }
    await new Promise((resolve) => {
        if ('requestIdleCallback' in window) {
            requestIdleCallback(resolve, { timeout: QUIET_WITHIN_MS });
        } else {
            setTimeout(resolve, 0);
        }
    });
}

async function sendKept(): Promise<void> {
    const sentry = await sentryOrNull();
    if (sentry === null) {
        return;
    }
    for (const { thrown, type } of kept.splice(0)) {
        sentry.captureException(thrown, {
            mechanism: { handled: false, type },
        });
    }
}

async function sentryOrNull(): Promise<BrowserSentry | null> {
    try {
        return await (page.loading ??= openSentry());
    } catch (error) {
        page.loading = null;
        console.warn('The error reports could not load:', error);
        return null;
    }
}

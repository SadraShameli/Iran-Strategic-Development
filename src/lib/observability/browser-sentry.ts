import {
    browserTracingIntegration,
    createUrlRouteProvider,
    init,
} from '@sentry/nextjs';

import { CHOICES } from './choices.ts';
import { BROWSER, reportOptions, TUNNEL } from './scrub.ts';

interface Choices {
    readonly hasWords: boolean;
    readonly routeOf?: (pathname: string) => string | undefined;
}

const PAGE_TIMES_ONLY = {
    enableLongAnimationFrame: false,
    enableLongTask: false,
    ignoreResourceSpans: [
        'resource.css',
        'resource.img',
        'resource.link',
        'resource.other',
        'resource.script',
    ],
    traceFetch: false,
    traceXHR: false,
};

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
    init({
        ...reportOptions({
            ...CHOICES,
            dsn,
            integrations: [browserTracingIntegration(PAGE_TIMES_ONLY)],
            program: BROWSER,
        }),
        ...pageNames(CHOICES),
        transportOptions: { fetchOptions: { referrerPolicy: 'same-origin' } },
        tunnel: TUNNEL,
    });
}

function pageNames({ routeOf }: Choices) {
    return (
        routeOf && {
            routeProvider: createUrlRouteProvider(({ pathname }) =>
                routeOf(pathname),
            ),
        }
    );
}

export {
    captureException,
    captureRouterTransitionStart,
    getClient,
    setUser,
} from '@sentry/nextjs';

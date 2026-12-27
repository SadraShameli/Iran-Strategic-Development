import { browserTracingIntegration, init } from '@sentry/nextjs';

import { CHOICES } from './choices.ts';
import { BROWSER, reportOptions, TUNNEL } from './scrub.ts';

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
        transportOptions: { fetchOptions: { referrerPolicy: 'same-origin' } },
        tunnel: TUNNEL,
    });
}

export {
    captureException,
    captureRouterTransitionStart,
    getClient,
    setUser,
} from '@sentry/nextjs';

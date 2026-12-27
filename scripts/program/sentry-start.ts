import { writeFile } from 'node:fs/promises';

import { sentryBunPlugin } from '@sentry/bun/plugin';
import type { BunPlugin } from 'bun';

export const SENTRY_START = 'instrumentation.mjs';

const START: BunPlugin = {
    name: 'sentry-start',
    async setup(builder) {
        const { banner } = builder.config;
        if (!banner) {
            throw new Error('The Sentry plugin for Bun gave no start code');
        }
        builder.config.banner = '';
        await writeFile(SENTRY_START, banner);
    },
};

export function sentryPlugins(): readonly BunPlugin[] {
    const instrumentation: unknown = sentryBunPlugin({
        release: { create: false, finalize: false },
        sourcemaps: { injectDebugIds: false, upload: false },
        telemetry: false,
    });
    if (!isPlugin(instrumentation)) {
        throw new TypeError('The Sentry plugin for Bun has another shape');
    }
    return [instrumentation, START];
}

function isPlugin(value: unknown): value is BunPlugin {
    return (
        typeof value === 'object' &&
        value !== null &&
        'name' in value &&
        typeof value.name === 'string' &&
        'setup' in value &&
        typeof value.setup === 'function'
    );
}

import { compileProgram } from './program/compile-program';
import { SENTRY_START, sentryPlugins } from './program/sentry-start';

const reports = process.env.NEXT_PUBLIC_SENTRY_DSN
    ? {
          copied: ['node_modules/@sentry'],
          plugins: sentryPlugins(),
          startsWith: SENTRY_START,
      }
    : {};

await compileProgram({
    ...reports,
    external: ['sharp'],
    launch: ['scripts/program/prepare-runtime.ts'],
    output: process.env.NEXT_DIST_DIR ?? '.next',
});

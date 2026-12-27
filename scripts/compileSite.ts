import { compileProgram } from './program/compile-program';

await compileProgram({
    external: ['sharp'],
    launch: ['scripts/program/prepare-runtime.ts'],
    output: process.env.NEXT_DIST_DIR ?? '.next',
});

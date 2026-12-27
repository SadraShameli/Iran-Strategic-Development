import { compileProgram } from './program/compile-program';

await compileProgram({
    launch: ['scripts/program/prepare-runtime.ts'],
    output: process.env.NEXT_DIST_DIR ?? '.next',
});

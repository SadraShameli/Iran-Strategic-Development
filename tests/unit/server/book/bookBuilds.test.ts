import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { type BuildInfo, BuildState } from '~/lib/book/snapshot';
import { BookBuilder } from '~/server/book/BookBuilder';
import {
    buildInBackground,
    buildWhenOutdated,
    isBookBuilding,
    requestBuild,
} from '~/server/book/bookBuilds';

const BUILD: BuildInfo = {
    diagnostics: [],
    durationMs: 1,
    finishedAt: '2026-12-01T08:00:00.000Z',
    sourceSha: 'sha',
    state: BuildState.Succeeded,
};
const output = await mkdtemp(path.join(tmpdir(), 'book-builds-'));

const build = vi.spyOn(BookBuilder.prototype, 'build');
const hasTried = vi.spyOn(BookBuilder.prototype, 'hasTriedCurrentText');
const complaints = vi.spyOn(console, 'error');

beforeEach(() => {
    vi.stubEnv('BOOK_OUTPUT_DIRECTORY', output);
    vi.stubGlobal('bookBuildQueue', undefined);
    vi.stubGlobal('bookFreshnessCheckedAt', undefined);
    build.mockReset().mockResolvedValue(BUILD);
    hasTried.mockReset().mockResolvedValue(true);
    complaints.mockReset().mockReturnValue();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

afterAll(async () => {
    vi.restoreAllMocks();
    await rm(output, { force: true, recursive: true });
});

describe('requestBuild', () => {
    it('answers with the build that ran, shared by requests that come together', async () => {
        await expect(
            Promise.all([requestBuild(), requestBuild()]),
        ).resolves.toEqual([BUILD, BUILD]);
        expect(build).toHaveBeenCalledOnce();
    });
});

describe('buildInBackground', () => {
    it('counts as building from the first moment until the build ended', async () => {
        const { promise, resolve } = Promise.withResolvers<BuildInfo>();
        build.mockReturnValue(promise);
        expect(isBookBuilding()).toBe(false);

        buildInBackground();
        expect(isBookBuilding()).toBe(true);
        resolve(BUILD);

        await vi.waitFor(() => {
            expect(isBookBuilding()).toBe(false);
        });
        expect(build).toHaveBeenCalledOnce();
    });

    it('never throws, but logs why a build could not run, without the query', async () => {
        build.mockRejectedValue(
            new Error('Failed query: select "text"', {
                cause: new Error('connection refused'),
            }),
        );

        buildInBackground();

        await vi.waitFor(() => {
            expect(complaints).toHaveBeenCalledWith(
                'The book could not be built: Error: A database query failed; caused by Error: connection refused',
            );
        });
    });
});

describe('buildWhenOutdated', () => {
    it('builds a text that was never tried', async () => {
        hasTried.mockResolvedValue(false);

        buildWhenOutdated();

        await vi.waitFor(() => {
            expect(build).toHaveBeenCalledOnce();
        });
    });

    it('leaves a text that was tried alone, and looks at most every five seconds', async () => {
        vi.useFakeTimers({ now: 1_000_000, toFake: ['Date'] });
        buildWhenOutdated();
        buildWhenOutdated();
        await vi.waitFor(() => {
            expect(hasTried).toHaveBeenCalledOnce();
        });

        vi.setSystemTime(1_004_999);
        buildWhenOutdated();
        vi.setSystemTime(1_005_000);
        buildWhenOutdated();

        await vi.waitFor(() => {
            expect(hasTried).toHaveBeenCalledTimes(2);
        });
        expect(build).not.toHaveBeenCalled();
    });

    it('does not look while a build is running', async () => {
        const { promise, resolve } = Promise.withResolvers<BuildInfo>();
        build.mockReturnValue(promise);
        const running = requestBuild();

        buildWhenOutdated();
        resolve(BUILD);
        await running;

        expect(hasTried).not.toHaveBeenCalled();
    });
});

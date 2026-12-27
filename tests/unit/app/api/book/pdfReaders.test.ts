import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { GET } from '~/app/api/book/pdf/[version]/route';

const OPEN_FILES = '/dev/fd';
const READERS = 20;
const VERSION = 'd'.repeat(64);
const BYTES = 300_000;
const output = await mkdtemp(path.join(tmpdir(), 'pdf-readers-'));

async function openFiles(): Promise<number> {
    const names = await readdir(OPEN_FILES);
    return names.length;
}

function pdf(
    version: string,
    headers: Record<string, string>,
): Promise<Response> {
    return GET(
        new Request(`http://localhost/api/book/pdf/${version}`, { headers }),
        { params: Promise.resolve({ version }) },
    );
}

beforeAll(async () => {
    await mkdir(path.join(output, 'versions'));
    await writeFile(
        path.join(output, 'versions', `${VERSION}.pdf`),
        new Uint8Array(BYTES).fill(7),
    );
});

beforeEach(() => {
    vi.stubEnv('BOOK_OUTPUT_DIRECTORY', output);
    vi.stubEnv('NODE_ENV', 'development');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

afterAll(async () => {
    await rm(output, { force: true, recursive: true });
});

describe('GET /api/book/pdf/[version] and readers who leave', () => {
    it('keeps no file open for answers nobody starts to read', async () => {
        const before = await openFiles();

        const answers = await Promise.all(
            Array.from({ length: READERS }, () => pdf(VERSION, {})),
        );
        await new Promise((resolve) => {
            setTimeout(resolve, 50);
        });

        expect(answers.every(({ status }) => status === 200)).toBe(true);
        expect(await openFiles()).toBeLessThan(before + READERS);
    });

    it('closes the file when a reader leaves halfway', async () => {
        const before = await openFiles();
        for (let reader = 0; reader < READERS; reader++) {
            const answer = await pdf(VERSION, {});
            const stream = answer.body?.getReader();
            await stream?.read();
            await stream?.cancel();
        }

        expect(await openFiles()).toBeLessThan(before + READERS);
    });

    it('sends the whole file, a 304 for a known one and a 404 for a missing one', async () => {
        const answer = await pdf(VERSION, {});

        expect(answer.headers.get('content-length')).toBe(String(BYTES));
        expect(await answer.bytes()).toEqual(new Uint8Array(BYTES).fill(7));
        const known = await pdf(VERSION, { 'if-none-match': `"${VERSION}"` });
        const missing = await pdf('e'.repeat(64), {});
        expect([known.status, missing.status]).toEqual([304, 404]);
    });
});

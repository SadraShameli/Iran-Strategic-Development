import {
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    rm,
    writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { compareText } from '~/lib/book/compareText';
import { MatchMode, PersianPattern } from '~/lib/book/search/PersianPattern';
import { BookWorkspace } from '~/server/book/BookWorkspace';
import { HighlightService } from '~/server/book/HighlightService';
import { SnapshotStore } from '~/server/book/SnapshotStore';
import { TypstTool } from '~/server/book/TypstTool';

import { writeExecutable } from './fakeExecutables';

const root = await mkdtemp(path.join(tmpdir(), 'highlight-'));
const bin = path.join(root, 'bin');
const output = path.join(root, 'output');
const calls = path.join(root, 'calls.txt');
const holding = path.join(root, 'holding');
const VERSION = 'a'.repeat(64);
const chapters = path.join(output, 'sources', VERSION, 'content', 'book');
const store = new SnapshotStore(output);
const HITS = [
    { page: 2, y: 120.46 },
    { page: 3, y: 80 },
];
const SOIL = { mode: MatchMode.Substring, query: 'خاک', version: VERSION };

const TYPST = String.raw`echo "$1" >> "${calls}"
printf '%s\n' "$@" > "${root}/arguments-$1.txt"
while [ -f "${holding}" ]; do sleep 0.02; done
case "$1" in
  compile)
    if [ -f "${root}/compile-fails" ]; then echo "typst/book.typ:1:1: error: boom" >&2; exit 1; fi
    for output; do :; done
    printf 'highlighted' > "$output"
    ;;
  eval)
    cat "${root}/hits.json"
    ;;
esac`;

beforeAll(async () => {
    await writeExecutable(bin, 'typst', TYPST);
});

beforeEach(async () => {
    await rm(output, { force: true, recursive: true });
    await Promise.all(
        ['compile-fails', 'holding'].map((name) =>
            rm(path.join(root, name), { force: true }),
        ),
    );
    await writeFile(calls, '');
    await writeFile(path.join(root, 'hits.json'), '[[2, 120.456], [3, 80]]');
    await mkdir(chapters, { recursive: true });
    await writeFile(path.join(chapters, 'soil.md'), '# خاک\n');
});

afterAll(async () => {
    await rm(root, { force: true, recursive: true });
});

async function argumentsOf(command: string): Promise<string[]> {
    const text = await readFile(
        path.join(root, `arguments-${command}.txt`),
        'utf8',
    );
    return text.trimEnd().split('\n');
}

async function highlightFiles(): Promise<string[]> {
    try {
        return await readdir(store.highlightDirectory);
    } catch {
        return [];
    }
}

function service(capacity?: number): HighlightService {
    return new HighlightService(
        new BookWorkspace(root, output),
        store,
        new TypstTool(bin),
        capacity,
    );
}

async function typstCalls(): Promise<string[]> {
    const text = await readFile(calls, 'utf8');
    return text.split('\n').filter(Boolean);
}

function waiting(): AbortSignal {
    return new AbortController().signal;
}

describe('HighlightService.highlight', () => {
    it('asks Typst where the words are and then typesets the highlighted book', async () => {
        const result = await service().highlight(
            { ...SOIL, mode: MatchMode.WholeWord },
            waiting(),
        );

        expect(result?.hits).toEqual(HITS);
        expect(result?.pdf).toMatch(/^[\da-f]{40}$/u);
        await expect(
            readFile(store.pdfPath(result?.pdf ?? '') ?? '', 'utf8'),
        ).resolves.toBe('highlighted');
        await expect(typstCalls()).resolves.toEqual(['eval', 'compile']);
        const pattern = PersianPattern.compile('خاک', MatchMode.WholeWord);
        const [compile, evaluation] = await Promise.all([
            argumentsOf('compile'),
            argumentsOf('eval'),
        ]);
        for (const call of [compile, evaluation]) {
            expect(call).toContain(`highlight=${pattern?.toTypstRegex()}`);
            expect(call).toContain(
                `highlight-word=${pattern?.toTypstWordRegex()}`,
            );
            expect(call).toContain(path.join(output, 'sources', VERSION));
        }
        expect(evaluation[1]).toBe(
            'query(<search-hit>).map(hit => { let at = hit.location().position(); (at.page, at.y / 1pt) })',
        );
    });

    it('reuses a highlight for the same search, however it is spelled', async () => {
        const highlights = service();
        const first = await highlights.highlight(
            { ...SOIL, query: 'کتاب' },
            waiting(),
        );
        const again = await highlights.highlight(
            { ...SOIL, query: ' كتاب ' },
            waiting(),
        );

        expect(again).toEqual(first);
        await expect(typstCalls()).resolves.toEqual(['eval', 'compile']);
    });

    it('keeps only the newest highlights and their files', async () => {
        const highlights = service(2);
        await mkdir(store.highlightDirectory, { recursive: true });
        await writeFile(
            path.join(store.highlightDirectory, `${'f'.repeat(40)}.pdf`),
            'left over',
        );
        const results = await Array.fromAsync(['خاک', 'آب', 'بذر'], (query) =>
            highlights.highlight({ ...SOIL, query }, waiting()),
        );

        const files = await highlightFiles();

        expect(files.toSorted(compareText)).toEqual(
            results
                .slice(1)
                .map((result) => `${result?.pdf ?? ''}.pdf`)
                .toSorted(compareText),
        );
    });

    it('answers with the plain book, without typesetting it, when nothing matches', async () => {
        await writeFile(path.join(root, 'hits.json'), '[]');

        await expect(
            service().highlight({ ...SOIL, mode: MatchMode.Exact }, waiting()),
        ).resolves.toEqual({ hits: [], pdf: VERSION });
        await expect(highlightFiles()).resolves.toEqual([]);
        await expect(typstCalls()).resolves.toEqual(['eval']);
    });

    it('refuses a version whose sources are gone, and a blank query', async () => {
        await expect(
            service().highlight(
                { ...SOIL, version: 'b'.repeat(64) },
                waiting(),
            ),
        ).resolves.toBeNull();
        await expect(
            service().highlight({ ...SOIL, query: ' ' }, waiting()),
        ).resolves.toBeNull();
        await expect(typstCalls()).resolves.toEqual([]);
    });

    it('fails clearly when Typst does not list the words', async () => {
        await writeFile(path.join(root, 'hits.json'), '{"page": 2}');

        await expect(service().highlight(SOIL, waiting())).rejects.toThrow(
            'typst did not list the highlighted words',
        );
    });

    it('tries again after a highlight failed, and leaves no draft behind', async () => {
        const highlights = service();
        await writeFile(path.join(root, 'compile-fails'), '');

        await expect(highlights.highlight(SOIL, waiting())).rejects.toThrow(
            'boom',
        );
        await expect(highlightFiles()).resolves.toEqual([]);
        await rm(path.join(root, 'compile-fails'));
        await expect(
            highlights.highlight(SOIL, waiting()),
        ).resolves.toMatchObject({ hits: HITS });
        await expect(highlightFiles()).resolves.toHaveLength(1);
    });
});

describe('HighlightService and visitors who leave', () => {
    it('never starts for a request that already ended', async () => {
        await expect(
            service().highlight(SOIL, AbortSignal.abort()),
        ).rejects.toMatchObject({ name: 'AbortError' });
        await expect(typstCalls()).resolves.toEqual([]);
    });

    it('finishes for the one who still waits when another leaves', async () => {
        const highlights = service();
        const leaving = new AbortController();
        await writeFile(holding, '');
        const both = [
            highlights.highlight(SOIL, leaving.signal),
            highlights.highlight(SOIL, waiting()),
        ];
        await vi.waitFor(async () => {
            await expect(typstCalls()).resolves.toEqual(['eval']);
        });

        leaving.abort();
        await rm(holding);

        const [, stayed] = await Promise.all(both);
        expect(stayed?.hits).toEqual(HITS);
        await expect(typstCalls()).resolves.toEqual(['eval', 'compile']);
    });

    it('does not typeset when everyone left, and starts anew for the next visitor', async () => {
        const highlights = service();
        const first = new AbortController();
        const second = new AbortController();
        await writeFile(holding, '');
        const both = Promise.allSettled([
            highlights.highlight(SOIL, first.signal),
            highlights.highlight(SOIL, second.signal),
        ]);
        await vi.waitFor(async () => {
            await expect(typstCalls()).resolves.toEqual(['eval']);
        });

        first.abort();
        second.abort();
        await rm(holding);

        const outcomes = await both;
        expect(outcomes.map(({ status }) => status)).toEqual([
            'rejected',
            'rejected',
        ]);
        await expect(typstCalls()).resolves.toEqual(['eval']);
        await expect(
            highlights.highlight(SOIL, waiting()),
        ).resolves.toMatchObject({ hits: HITS });
    });
});

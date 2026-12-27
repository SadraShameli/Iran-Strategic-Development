import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';
import {
    failedSnapshot,
    sampleSnapshot,
} from '~tests/unit/components/fixtures';

import { BookApi, StructureOutcomeKind } from '~/components/editor/BookApi';
import { BuildDiagnostics } from '~/components/overview/BuildDiagnostics';
import { HighlightStatus, useHighlight } from '~/hooks/useHighlight';
import { bookStructure } from '~/lib/book/editing/bookStructure';
import { entryGone } from '~/lib/book/editing/editRefusals';
import { pickerSections } from '~/lib/book/editing/pickerSections';
import { StructureOp } from '~/lib/book/editing/structureEdits';
import { parseManifest } from '~/lib/book/manifest';
import { EntryKind } from '~/lib/book/snapshot';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';

const REF = { kind: EntryKind.Chapter, number: 45 };
const views: Mounted[] = [];

afterEach(() => {
    for (const view of views.splice(0)) view.unmount();
    vi.unstubAllGlobals();
});

function answering(body: object, status: number): BookApi {
    return new BookApi(() => Promise.resolve(Response.json(body, { status })));
}

function Probe({ query }: Readonly<{ query: string }>) {
    const { status } = useHighlight(query, null, 'f'.repeat(64));
    return <output>{status}</output>;
}

describe('what the server refuses', () => {
    it('reaches the page with its code', async () => {
        const refusal = entryGone(REF);

        await expect(
            answering(refusal, 400).structure(
                { entry: REF, op: StructureOp.Remove },
                { expect: {}, manifestSha: 'a'.repeat(64) },
            ),
        ).resolves.toEqual({ ...refusal, kind: StructureOutcomeKind.Refused });
    });

    it('is not repeated in English when the server itself failed', async () => {
        await expect(
            answering({ error: 'The reason is in its log.' }, 500).files(),
        ).rejects.toThrow('HTTP 500');
    });

    it('lists removed files apart from the files of the book', async () => {
        const gone = 'content/book/part-1/old-pots.md';
        const files = await answering(
            { files: ['content/book/book.yml'], removed: [gone] },
            200,
        ).files();
        const sections = pickerSections(
            files,
            bookStructure(sampleSnapshot()),
            textIn(Locale.Persian, 'editor'),
        );

        expect(sections.at(-2)).toMatchObject({
            items: [{ file: gone, label: 'old-pots.md' }],
            title: 'حذف‌شده‌ها، همراه با نسخه‌های پیشین',
        });
    });
});

describe('BuildDiagnostics', () => {
    it('explains a mistake in book.yml and of the typesetter in the language of the reader', () => {
        const { issues } = parseManifest('title: باغ', 'content/book/book.yml');
        const { build } = failedSnapshot();
        const view = mount(
            <BuildDiagnostics
                book={sampleSnapshot()}
                build={{
                    ...build,
                    diagnostics: [...issues, ...build.diagnostics],
                }}
                hasVersion
            />,
            Locale.Persian,
        );
        views.push(view);

        expect(textOf(view.container)).toContain('نوشته نشده است');
        expect(textOf(view.container)).not.toContain('expected array');
        expect(textOf(view.container)).toContain('PDF ساخته نمی‌شود');
        expect(textOf(view.container)).not.toContain('unknown variable');
    });
});

describe('useHighlight', () => {
    it('says when a search matches too often', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.resolve(new Response('{}', { status: 422 }))),
        );
        const view = mount(<Probe query="ا" />);
        views.push(view);
        await act(() => Promise.resolve());

        expect(textOf(view.container)).toBe(HighlightStatus.TooMany);
    });

    it('stops waiting when the request fails', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.reject(new TypeError('offline'))),
        );
        const view = mount(<Probe query="گلدان" />);
        views.push(view);
        await act(() => Promise.resolve());

        expect(textOf(view.container)).toBe(HighlightStatus.Unavailable);
    });
});

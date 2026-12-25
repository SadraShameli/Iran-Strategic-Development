import { describe, expect, it } from 'vitest';

import {
    alreadyWritten,
    entryGone,
    nextToItself,
    topLevelOnly,
    writtenInFile,
} from '~/lib/book/editing/editRefusals';
import {
    attachFile,
    insertEntry,
    moveEntry,
    removeEntry,
    renameEntry,
} from '~/lib/book/editing/manifestEdits';
import { PlacementPosition } from '~/lib/book/editing/structureEdits';
import { manifestChapters, parseManifest } from '~/lib/book/manifest';
import { EntryKind } from '~/lib/book/snapshot';

const BOOK = `title: کتاب
firstChapter: 0
contents:
    # آغاز کتاب
    - planned: مبانی
    - part: بخش یک
      chapters:
          - planned: اول
          - part-1/one.md
    - note: یادداشت روش
      planned: از خاک تا گلدان
    - chapters/six.md
    - part: بخش دو
      chapters:
          - planned: true
`;

const chapter = (number: number) => ({ kind: EntryKind.Chapter, number });
const part = (number: number) => ({ kind: EntryKind.Part, number });
const firstNote = () => ({ kind: EntryKind.Note, number: 1 });

function chapterTitles(text: string): (null | string)[] {
    const { manifest } = parseManifest(text, 'content/book/book.yml');
    if (manifest === null) throw new Error('the edit broke book.yml');
    return manifestChapters(manifest).map((entry) =>
        entry.planned ? entry.title : entry.file,
    );
}

function edited(result: {
    error?: string;
    ok: boolean;
    text?: string;
}): string {
    if (!result.ok || result.text === undefined) {
        throw new Error(result.error ?? 'the edit failed');
    }
    return result.text;
}

describe('insertEntry', () => {
    it('adds a planned chapter inside a part and keeps the rest of the file as it was', () => {
        const text = edited(
            insertEntry(
                BOOK,
                { kind: EntryKind.Chapter, title: 'تازه' },
                { position: PlacementPosition.After, target: chapter(1) },
            ),
        );

        expect(text).toBe(
            BOOK.replace(
                '          - planned: اول\n',
                '          - planned: اول\n          - planned: تازه\n',
            ),
        );
    });

    it('adds a written chapter at the end of a part', () => {
        const text = edited(
            insertEntry(
                BOOK,
                {
                    file: 'part-2/new.md',
                    kind: EntryKind.Chapter,
                    title: 'تازه',
                },
                { part: 2, position: PlacementPosition.End },
            ),
        );

        expect(chapterTitles(text).at(-1)).toBe('part-2/new.md');
    });

    it('adds a standalone chapter next to a part, a part next to a note and a note before a standalone chapter', () => {
        const withChapter = edited(
            insertEntry(
                BOOK,
                { kind: EntryKind.Chapter, title: 'میانه' },
                { position: PlacementPosition.Before, target: part(2) },
            ),
        );
        const withPart = edited(
            insertEntry(
                withChapter,
                { kind: EntryKind.Part, title: 'بخش تازه' },
                { position: PlacementPosition.After, target: firstNote() },
            ),
        );
        const withNote = edited(
            insertEntry(
                withPart,
                {
                    kind: EntryKind.Note,
                    label: 'یادداشت دوم',
                    title: 'درباره روش',
                },
                { position: PlacementPosition.Before, target: chapter(3) },
            ),
        );

        expect(withNote).toContain(
            '    - note: یادداشت روش\n      planned: از خاک تا گلدان\n    - part: بخش تازه\n      chapters: []\n    - note: یادداشت دوم\n      planned: درباره روش\n    - chapters/six.md\n    - planned: میانه\n    - part: بخش دو\n',
        );
    });

    it('keeps notes and parts at the top level of the book', () => {
        expect(
            insertEntry(
                BOOK,
                { kind: EntryKind.Note, label: 'یادداشت', title: 'عنوان' },
                { position: PlacementPosition.After, target: chapter(1) },
            ),
        ).toEqual({
            ...topLevelOnly(EntryKind.Note),
            ok: false,
        });
        expect(
            insertEntry(
                BOOK,
                { kind: EntryKind.Part, title: 'بخش' },
                { part: 1, position: PlacementPosition.End },
            ).ok,
        ).toBe(false);
    });

    it('explains a target that does not exist', () => {
        expect(
            insertEntry(
                BOOK,
                { kind: EntryKind.Chapter, title: 'تازه' },
                { position: PlacementPosition.After, target: chapter(45) },
            ),
        ).toEqual({
            ...entryGone({ kind: EntryKind.Chapter, number: 45 }),
            ok: false,
        });
        expect(
            insertEntry(
                BOOK,
                { kind: EntryKind.Chapter, title: 'تازه' },
                { part: 9, position: PlacementPosition.End },
            ),
        ).toEqual({
            ...entryGone({ kind: EntryKind.Part, number: 9 }),
            ok: false,
        });
    });
});

describe('moveEntry', () => {
    it('moves a chapter out of its part, renumbering the book', () => {
        const text = edited(
            moveEntry(BOOK, chapter(2), {
                position: PlacementPosition.After,
                target: chapter(3),
            }),
        );

        expect(chapterTitles(text)).toEqual([
            'مبانی',
            'اول',
            'chapters/six.md',
            'part-1/one.md',
            null,
        ]);
    });

    it('moves a whole part and leaves an emptied part in place', () => {
        const moved = edited(
            moveEntry(BOOK, part(2), {
                position: PlacementPosition.Before,
                target: chapter(0),
            }),
        );
        const emptied = edited(
            moveEntry(moved, chapter(0), {
                part: 2,
                position: PlacementPosition.End,
            }),
        );

        expect(moved.indexOf('- part: بخش دو')).toBeLessThan(
            moved.indexOf('- planned: مبانی'),
        );
        expect(emptied).toContain('      chapters: []\n');
    });

    it('refuses to put a part inside a part or an entry next to itself', () => {
        expect(
            moveEntry(BOOK, part(2), {
                position: PlacementPosition.Before,
                target: chapter(1),
            }).ok,
        ).toBe(false);
        expect(
            moveEntry(BOOK, chapter(1), {
                position: PlacementPosition.After,
                target: chapter(1),
            }),
        ).toEqual({ ...nextToItself(), ok: false });
    });
});

describe('renameEntry', () => {
    it('renames parts, note labels and planned titles', () => {
        const withPart = edited(
            renameEntry(BOOK, part(1), { title: 'بخش نخستین' }),
        );
        const withNote = edited(
            renameEntry(withPart, firstNote(), {
                label: 'یادداشت',
                title: 'روش',
            }),
        );
        const text = edited(
            renameEntry(withNote, chapter(4), { title: 'آینده' }),
        );

        expect(text).toContain('    - part: بخش نخستین\n');
        expect(text).toContain('    - note: یادداشت\n      planned: روش\n');
        expect(text).toContain('          - planned: آینده\n');
    });

    it('sends the title of a written chapter to its file', () => {
        expect(renameEntry(BOOK, chapter(2), { title: 'تازه' })).toEqual({
            ...writtenInFile(
                { kind: EntryKind.Chapter, number: 2 },
                'part-1/one.md',
            ),
            ok: false,
        });
    });
});

describe('removeEntry', () => {
    it('takes an entry out of book.yml and leaves its file alone', () => {
        const text = edited(removeEntry(BOOK, chapter(3)));

        expect(text).not.toContain('chapters/six.md');
        expect(chapterTitles(text)).toEqual([
            'مبانی',
            'اول',
            'part-1/one.md',
            null,
        ]);
    });
});

describe('attachFile', () => {
    it('turns a planned chapter or note into a written one', () => {
        const withChapter = edited(
            attachFile(BOOK, chapter(0), 'chapters/مبانی.md'),
        );
        const withNote = edited(
            attachFile(withChapter, firstNote(), 'notes/روش.md'),
        );

        expect(withNote).toContain('    - chapters/مبانی.md\n');
        expect(withNote).toContain(
            '    - note: یادداشت روش\n      file: notes/روش.md\n',
        );
    });

    it('does not replace the file of a written chapter', () => {
        expect(attachFile(BOOK, chapter(2), 'x.md')).toEqual({
            ...alreadyWritten(
                { kind: EntryKind.Chapter, number: 2 },
                'part-1/one.md',
            ),
            ok: false,
        });
    });
});

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import {
    alreadyWritten,
    entryGone,
    nextToItself,
    topLevelOnly,
    writtenInFile,
} from '~/lib/book/editing/editRefusals';
import {
    attachFile,
    fillTranslations,
    insertEntry,
    type ListedEntry,
    moveEntry,
    newManifest,
    removeEntry,
    renameEntry,
    withoutTranslations,
} from '~/lib/book/editing/manifestEdits';
import {
    type EntryRef,
    PlacementPosition,
} from '~/lib/book/editing/structureEdits';
import { manifestChapters, parseManifest } from '~/lib/book/manifest';
import { EntryKind } from '~/lib/book/snapshot';
import type { Translations } from '~/lib/book/translations';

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

describe('translated names', () => {
    const SIX = '    - chapters/six.md\n';
    const SIX_IN_ENGLISH =
        '    - file: chapters/six.md\n      titles:\n          en: Six\n';

    function renamed(
        text: string,
        ref: EntryRef,
        names: Parameters<typeof renameEntry>[2],
    ): string {
        return edited(renameEntry(text, ref, names));
    }

    it('make a mapping of a written chapter, and a plain file name of it again', () => {
        const translated = renamed(BOOK, chapter(3), { titles: { en: 'Six' } });

        expect(translated).toBe(BOOK.replace(SIX, SIX_IN_ENGLISH));
        expect(renamed(translated, chapter(3), { titles: {} })).toBe(BOOK);
    });

    it('stand right after the name they translate', () => {
        const text = renamed(
            renamed(BOOK, part(1), { titles: { en: 'One', nl: 'Een' } }),
            firstNote(),
            { labels: { en: 'Method' }, titles: { nl: 'Van grond tot pot' } },
        );

        expect(text).toContain(
            `    - part: بخش یک
      titles:
          en: One
          nl: Een
      chapters:
          - planned: اول
`,
        );
        expect(text).toContain(
            `    - note: یادداشت روش
      labels:
          en: Method
      planned: از خاک تا گلدان
      titles:
          nl: Van grond tot pot
`,
        );
    });

    it('keep the note of the maintainer above a chapter', () => {
        const book = BOOK.replace(SIX, `    # مهم\n${SIX}`);
        const translated = renamed(book, chapter(3), { titles: { en: 'Six' } });

        expect(translated).toBe(book.replace(SIX, SIX_IN_ENGLISH));
        expect(renamed(translated, chapter(3), { titles: {} })).toBe(book);
    });

    it('keep the note of the maintainer beside a chapter', () => {
        const book = BOOK.replace('chapters/six.md', 'chapters/six.md # مهم');
        const translated = renamed(book, chapter(3), { titles: { en: 'Six' } });

        expect(translated).toContain('مهم');
        expect(renamed(translated, chapter(3), { titles: {} })).toBe(book);
    });

    it('come with a new entry', () => {
        const end = { position: PlacementPosition.End } as const;
        const titles = { en: 'New', nl: ' ' };
        const text = [
            { file: 'new.md', kind: EntryKind.Chapter, title: 'تازه', titles },
            { kind: EntryKind.Part, title: 'بخش تازه', titles },
            {
                kind: EntryKind.Note,
                label: 'یادداشت',
                labels: { nl: 'Notitie' },
                title: 'پایان',
                titles,
            },
        ].reduce<string>(
            (book, entry) =>
                edited(insertEntry(book, entry as ListedEntry, end)),
            BOOK,
        );

        expect(text.slice(BOOK.length)).toBe(`    - file: new.md
      titles:
          en: New
    - part: بخش تازه
      titles:
          en: New
      chapters: []
    - note: یادداشت
      labels:
          nl: Notitie
      planned: پایان
      titles:
          en: New
`);
    });

    it('go along when an entry moves or is written', () => {
        const planned = renamed(BOOK, chapter(0), {
            titles: { en: 'Foundations' },
        });
        const moved = edited(
            moveEntry(planned, chapter(0), {
                part: 2,
                position: PlacementPosition.End,
            }),
        );
        const written = edited(
            attachFile(planned, chapter(0), 'foundations.md'),
        );

        expect(moved).toContain(
            `          - planned: مبانی
            titles:
                en: Foundations
`,
        );
        expect(written).toContain(
            `    - file: foundations.md
      titles:
          en: Foundations
`,
        );
    });

    it('start with the book itself', () => {
        expect(newManifest({ title: 'باغ' }, 'soil.md')).toBe(
            'title: باغ\nfirstChapter: 0\ncontents:\n    - soil.md\n',
        );
        expect(
            newManifest({ title: 'باغ', titles: { en: 'Garden' } }, 'soil.md', {
                nl: 'Grond',
            }),
        ).toBe(`title: باغ
titles:
    en: Garden
firstChapter: 0
contents:
    - file: soil.md
      titles:
          nl: Grond
`);
    });
});

describe('fillTranslations', () => {
    const BOTH = { en: 'English', nl: 'Nederlands' };
    const TITLES = new Map([
        ['chapters/six.md', 'شش'],
        ['part-1/one.md', 'یک'],
    ]);

    function translated(names: readonly string[]) {
        const known: Record<string, Translations> = {};
        for (const name of names) known[name] = BOTH;
        return known;
    }

    function filled(text: string, known: Record<string, Translations>) {
        const result = fillTranslations(
            text,
            TITLES,
            new Map(Object.entries(known)),
        );
        if (!result.ok) throw new Error(result.error);
        return result;
    }

    it('fills every name of the book by its exact Persian text', () => {
        const names = ['کتاب', 'مبانی', 'بخش یک', 'یک', 'یادداشت روش', 'شش'];
        const result = filled(BOOK, translated([...names, 'شش ']));
        const { manifest } = parseManifest(result.text, 'book.yml');

        expect(new Set(result.filled)).toEqual(new Set(names));
        expect(result.unused).toEqual(['شش ']);
        expect(result.missing).toEqual(['اول', 'از خاک تا گلدان', 'بخش دو']);
        expect(manifest?.titles).toEqual(BOTH);
        expect(manifest?.entries[2]).toMatchObject({ labels: BOTH });
        expect(manifest?.entries[3]).toMatchObject({
            file: 'chapters/six.md',
            titles: BOTH,
        });
    });

    it('never replaces what the author typed', () => {
        const typed = edited(
            renameEntry(BOOK, chapter(3), { titles: { en: 'My six' } }),
        );
        const { filled: names, text } = filled(typed, { شش: BOTH });

        expect(names).toEqual(['شش']);
        expect(text).toContain('en: My six\n          nl: Nederlands\n');
    });

    it('changes nothing the second time', () => {
        const first = filled(BOOK, { شش: BOTH });
        const second = filled(first.text, { شش: BOTH });

        expect(second.text).toBe(first.text);
        expect(second.filled).toEqual([]);
        expect(second.kept).toEqual(['شش']);
    });

    it('refuses a book whose order has a mistake', () => {
        expect(
            fillTranslations('title: 5', new Map(), new Map()),
        ).toMatchObject({ ok: false });
    });
});

describe('withoutTranslations', () => {
    it('gives the typesetter the book as it would be without translations', () => {
        const names = new Map([
            ['chapters/six.md', 'شش'],
            ['part-1/one.md', 'یک'],
        ]);
        const every = [
            'کتاب',
            'مبانی',
            'بخش یک',
            'اول',
            'یک',
            'یادداشت روش',
            'از خاک تا گلدان',
            'شش',
            'بخش دو',
        ];
        const translated = fillTranslations(
            BOOK,
            names,
            new Map(every.map((name) => [name, { en: 'E', nl: 'N' }])),
        );
        if (!translated.ok) throw new Error(translated.error);

        expect(translated.filled).toHaveLength(every.length);
        expect(parse(translated.text)).not.toEqual(parse(BOOK));
        expect(withoutTranslations(translated.text)).toBe(BOOK);
    });

    it('keeps the text of a book without translations letter for letter', () => {
        const text = '\uFEFFtitle:   باغ\ncontents: [ a.md,b.md ]\n\n# پایان';

        expect(withoutTranslations(text)).toBe(text);
    });
});

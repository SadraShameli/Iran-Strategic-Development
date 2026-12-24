import { describe, expect, it } from 'vitest';

import { classifyFileName } from '~/lib/book/corpus/classifyFileName';
import { DocumentKind } from '~/lib/book/corpus/enums';
import { type KnownTitle } from '~/lib/book/corpus/knownTitles';

import { DRIVE_EXPORT_FILE_NAMES } from '../../../../fixtures/driveExportFileNames';
import { FINAL_EXPORT_FILE_NAMES } from '../../../../fixtures/finalExportFileNames';

const { Manuscript, Protocol } = DocumentKind;
const KNOWN_TITLES: readonly KnownTitle[] = [
    { kind: Manuscript, slug: 'old-garden-draft', title: 'پیش‌نویس کهنه' },
    { kind: Manuscript, slug: 'closing-sheets', title: 'برگه های پایانی' },
    {
        kind: Manuscript,
        slug: 'pot-comparison',
        title: 'سنجش گلدان‌ها',
    },
    { kind: Protocol, slug: 'garden-handbook', title: 'دستور بزرگ' },
    { kind: Protocol, slug: 'watering-guide', title: 'دستور تازه آبیاری' },
    {
        kind: Protocol,
        slug: 'watering-guide-old',
        title: 'دستور کهنه آبیاری',
    },
    {
        kind: Protocol,
        slug: 'first-day-sheet',
        title: 'برگه نخستین روز',
    },
    { kind: Protocol, slug: 'garden-map', title: 'نقشه پایانی' },
];

const EXPORTS = [
    ['the first export', DRIVE_EXPORT_FILE_NAMES],
    ['the final export', FINAL_EXPORT_FILE_NAMES],
] as const;

function fileNamed(
    fragment: string,
    names: readonly string[] = DRIVE_EXPORT_FILE_NAMES,
): string {
    const matches = names.filter((name) =>
        name.normalize('NFC').includes(fragment),
    );
    if (matches.length !== 1 || matches[0] === undefined) {
        throw new Error(`expected one file containing ${fragment}`);
    }
    return matches[0];
}

describe.each(EXPORTS)('classifyFileName on %s', (_, names) => {
    const classified = names.map((name) =>
        classifyFileName(name, KNOWN_TITLES),
    );

    it('gives every document a unique id', () => {
        const ids = classified.map(({ id }) => id);

        expect(ids.length).toBeGreaterThan(10);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('produces titles that are NFC, use Persian letters and single spaces', () => {
        for (const { title } of classified) {
            expect(title).toBe(title.normalize('NFC'));
            expect(title).not.toMatch(/[يك]/);
            expect(title).not.toMatch(/\s{2}|^\s|\s$|_$/);
        }
    });

    it('leaves only the one name that follows no pattern unclassified', () => {
        const unclassified = classified.filter(
            ({ kind }) => kind === DocumentKind.Unclassified,
        );

        expect(unclassified.map(({ title }) => title)).toEqual([
            'یادداشت‌های پراکنده بام',
        ]);
        expect(unclassified[0]?.id).toMatch(/^unclassified\/doc-[0-9a-f]+$/);
    });
});

describe('classifyFileName on chapter numbers and title separators', () => {
    it.each([
        ['فصل 12: آبیاری.docx', 'manuscripts/ch-12'],
        ['فصل ۳—پشت‌بام.docx', 'manuscripts/ch-3'],
        ['بخش ۲ – گلدان‌ها.docx', 'manuscripts/part-2'],
        ['جلد ۲ فصل ٤ — برداشت.docx', 'manuscripts/volume-2-ch-4'],
        ['فصل ششم: پشت‌بام.docx', 'manuscripts/ch-6'],
        ['پیش‌نویس کهنه باغ قسمت سوم.docx', 'manuscripts/old-garden-draft-3'],
        ['دستور تازه آبیاری قسمت 2.docx', 'protocols/watering-guide-2'],
    ])('reads %j as %s', (fileName, id) => {
        expect(classifyFileName(fileName, KNOWN_TITLES).id).toBe(id);
    });

    it.each(['فصلنامه ۲.docx', 'فصل ۱۲الف.docx', 'فصل.docx'])(
        'does not read %j as a chapter',
        (fileName) => {
            expect(classifyFileName(fileName).kind).toBe(
                DocumentKind.Unclassified,
            );
        },
    );
});

describe('classifyFileName rules', () => {
    it.each([
        ['P03-RC02', DocumentKind.Rc, 'rc/p03-rc02', 'P03-RC02'],
        ['R03-RC03', DocumentKind.Rc, 'rc/p03-rc03', 'P03-RC03'],
        ['P03- RC01', DocumentKind.Rc, 'rc/p03-rc01', 'P03-RC01 گلدان'],
        ['اجرای P03-RC04', DocumentKind.Rc, 'rc/p03-rc04', 'P03-RC04'],
        [
            'کل خوشه های P03',
            DocumentKind.ClusterAggregate,
            'clusters/p03-all',
            'کل خوشه های P03',
        ],
        [' خوشه ۱.docx', DocumentKind.Cluster, 'clusters/c01', 'خوشه ۱'],
        ['خوشه ۱۲_', DocumentKind.Cluster, 'clusters/c12', 'خوشه ۱۲'],
        [
            'نسخه تطبیقی گلدان P01',
            DocumentKind.Comparative,
            'comparative/p01',
            'نسخه تطبیقی گلدان P01',
        ],
        [
            'P02 نسخه تطبیقی',
            DocumentKind.Comparative,
            'comparative/p02',
            'P02 نسخه تطبیقی',
        ],
        ['GLOBAL AUDIT', DocumentKind.Audit, 'audits/global', 'GLOBAL AUDIT'],
        ['Pass B_', DocumentKind.Audit, 'audits/pass-b', 'Pass B'],
        [
            'ممیزی گلدان موج دوم',
            DocumentKind.Audit,
            'audits/wave-2',
            'ممیزی گلدان موج دوم',
        ],
        ['P03  ممیزی', DocumentKind.Audit, 'audits/p03', 'P03 ممیزی گلدان‌ها'],
        [
            'قفل گلدان‌های P01',
            DocumentKind.Audit,
            'audits/p01',
            'قفل گلدان‌های P01',
        ],
        [' هلند', DocumentKind.Country, 'countries/netherlands', 'هلند'],
        ['المان', DocumentKind.Country, 'countries/germany', 'المان'],
        ['مریکا', DocumentKind.Country, 'countries/united-states', 'آمریکا'],
        [
            'زاپن',
            DocumentKind.Topic,
            'topics/financial-literacy-japan',
            'سواد مالی باغچه ژاپن',
        ],
        [
            'سواد رسانه ای',
            DocumentKind.Topic,
            'topics/media-literacy',
            'سواد رسانه ای باغبان',
        ],
        [
            'کاشت در بالکن',
            DocumentKind.Manuscript,
            'manuscripts/part-2',
            'بخش دوم کاشت در بالکن؛ خاک، آب و آفتاب',
        ],
        [
            'فصل پنجم',
            DocumentKind.Manuscript,
            'manuscripts/part-1-ch-5',
            'بخش نخست مسئله خاک فصل پنجم آبیاری گلدان',
        ],
        [
            'جلد اول',
            DocumentKind.Manuscript,
            'manuscripts/volume-1',
            'جلد اول باغبانی',
        ],
        [
            'فصل دوم',
            DocumentKind.Manuscript,
            'manuscripts/ch-2',
            'فصل دوم خاک برگ',
        ],
        [
            'پیش‌نویس کهنه',
            DocumentKind.Manuscript,
            'manuscripts/old-garden-draft',
            'پیش‌نویس کهنه باغ',
        ],
        [
            'های پایانی باغ',
            DocumentKind.Manuscript,
            'manuscripts/closing-sheets',
            'برگه های پایانی باغ',
        ],
        [
            'سنجش گلدان‌ها',
            DocumentKind.Manuscript,
            'manuscripts/pot-comparison',
            'سنجش گلدان‌ها در بام',
        ],
        [
            'دستور بزرگ',
            DocumentKind.Protocol,
            'protocols/garden-handbook',
            'دستور بزرگ باغبانی',
        ],
        [
            'دستور کهنه آبیاری',
            DocumentKind.Protocol,
            'protocols/watering-guide-old',
            'دستور کهنه آبیاری',
        ],
        [
            'نخستین روز',
            DocumentKind.Protocol,
            'protocols/first-day-sheet',
            'برگه نخستین روز باغبان',
        ],
    ])('classifies the file containing %j', (fragment, kind, id, title) => {
        expect(
            classifyFileName(fileNamed(fragment), KNOWN_TITLES),
        ).toMatchObject({
            id,
            kind,
            title,
        });
    });

    it.each([
        [
            'فصل ۱',
            DocumentKind.Manuscript,
            'manuscripts/ch-1',
            'فصل ۱ — سیمای باغ شهری',
        ],
        [
            'قسمت ۲',
            DocumentKind.Manuscript,
            'manuscripts/old-garden-draft-2',
            'پیش‌نویس کهنه باغ قسمت ۲',
        ],
        [
            'نقشه پایانی',
            DocumentKind.Protocol,
            'protocols/garden-map',
            'نقشه پایانی باغ بام',
        ],
        [
            'سواد مالی',
            DocumentKind.Topic,
            'topics/financial-literacy',
            'سواد مالی باغچه',
        ],
    ])(
        'classifies the file of the final export containing %j',
        (fragment, kind, id, title) => {
            expect(
                classifyFileName(
                    fileNamed(fragment, FINAL_EXPORT_FILE_NAMES),
                    KNOWN_TITLES,
                ),
            ).toMatchObject({ id, kind, title });
        },
    );

    it('takes a known title only when no rule names the document', () => {
        const known = [
            { kind: DocumentKind.Topic, slug: 'soil', title: 'فصل ۲' },
            { kind: DocumentKind.Topic, slug: 'soil', title: 'یادداشت' },
        ];

        expect(classifyFileName('فصل ۲.docx', known).id).toBe(
            'manuscripts/ch-2',
        );
        expect(classifyFileName('یادداشت خاک.docx', known).id).toBe(
            'topics/soil',
        );
        expect(classifyFileName('یادداشت خاک.docx').kind).toBe(
            DocumentKind.Unclassified,
        );
    });

    it('keeps the original file name untouched', () => {
        const fileName = fileNamed('P03- RC01');

        expect(classifyFileName(fileName).fileName).toBe(fileName);
    });

    it('derives a stable id for an unclassified name', () => {
        const first = classifyFileName('یادداشت‌های پراکنده.docx');
        const second = classifyFileName('یادداشت‌های پراکنده_.docx');

        expect(first.kind).toBe(DocumentKind.Unclassified);
        expect(first.id).toBe(second.id);
    });

    it('still classifies a name without the .docx extension', () => {
        expect(classifyFileName('P18-RC02').id).toBe('rc/p18-rc02');
    });

    it('treats an empty name as unclassified', () => {
        const result = classifyFileName('.docx');

        expect(result.kind).toBe(DocumentKind.Unclassified);
        expect(result.title).toBe('');
    });
});

import { describe, expect, it } from 'vitest';

import { fileForEntry, slugOf } from '~/lib/book/editing/fileNames';
import { EntryKind } from '~/lib/book/snapshot';

describe('slugOf', () => {
    it.each([
        ['سیمای گلدان‌های شهر', 'simay-gldan-hay-shhr'],
        ['خاک، آب و نور کافی گلدان', 'khak-ab-va-nur-kafi-gldan'],
        ['«آموزشِ» عالی: PISA 2022', 'amuzsh-ali-pisa-2022'],
        ['آمـوزش   و  پرورش', 'amuzsh-va-prursh'],
        ['وضعيت كلاس ۱۴۰۵', 'vzit-klas-1405'],
        ['مسئله روئیدن', 'msileh-ruiidn'],
        ['Über Écoles', 'uber-ecoles'],
        ['آینده ایران و اوقات', 'ayndeh-iran-va-ughat'],
        ['چرخه یادگیری', 'chrkheh-yadgiri'],
    ])('writes %j in Latin letters as %j', (title, slug) => {
        expect(slugOf(title)).toBe(slug);
    });

    it('keeps long titles to forty letters and whole words', () => {
        const title =
            'نقشه یکپارچه باغچه‌های آینده شهر و روش آبیاری و هرس پیوسته آن';
        const slug = slugOf(title);

        expect(slug).toMatch(/^[\da-z]+(?:-[\da-z]+)*$/u);
        expect(slug.length).toBeLessThanOrEqual(40);
        expect(slugOf(`${title} و باز هم بیشتر`)).toBe(slug);
        expect(slugOf('نقشه یکپارچه باغچه')).toBe(
            slug.split('-').slice(0, 3).join('-'),
        );
    });

    it('cuts a single word that is longer than the limit', () => {
        expect(slugOf('ب'.repeat(90))).toBe('b'.repeat(40));
    });

    it('falls back to a plain name when nothing is left', () => {
        expect(slugOf('؟!…')).toBe('untitled');
    });
});

describe('fileForEntry', () => {
    it('names files after titles, never after numbers', () => {
        expect(
            fileForEntry({
                kind: EntryKind.Chapter,
                part: 'خاک‌شناسی باغچه‌های شهر',
                taken: [],
                title: 'سیمای گلدان‌های شهر',
            }),
        ).toBe('khak-shnasi-baghcheh-hay-shhr/simay-gldan-hay-shhr.md');
        expect(
            fileForEntry({
                kind: EntryKind.Chapter,
                part: null,
                taken: [],
                title: 'پیش از کاشت',
            }),
        ).toBe('chapters/pish-az-kasht.md');
        expect(
            fileForEntry({
                kind: EntryKind.Note,
                part: null,
                taken: [],
                title: 'از خاک تا گلدان',
            }),
        ).toBe('notes/az-khak-ta-gldan.md');
    });

    it('never reuses a file name that is taken', () => {
        expect(
            fileForEntry({
                kind: EntryKind.Chapter,
                part: null,
                taken: ['chapters/mbani.md', 'chapters/mbani-2.md'],
                title: 'مبانی',
            }),
        ).toBe('chapters/mbani-3.md');
    });
});

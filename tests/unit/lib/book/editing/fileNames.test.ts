import { describe, expect, it } from 'vitest';

import { fileForEntry, slugOf } from '~/lib/book/editing/fileNames';
import { EntryKind } from '~/lib/book/snapshot';

describe('slugOf', () => {
    it.each([
        ['سیمای گلدان‌های شهر', 'سیمای-گلدان-های-شهر'],
        [
            'چرا گلدان‌های پارسال سبز نشده‌اند؟',
            'چرا-گلدان-های-پارسال-سبز-نشده-اند',
        ],
        ['خاک، آب و نور کافی گلدان', 'خاک-آب-و-نور-کافی-گلدان'],
        ['«آموزشِ» عالی: PISA 2022', 'آموزش-عالی-pisa-2022'],
        ['آمـوزش   و  پرورش', 'آموزش-و-پرورش'],
    ])('turns %j into %j', (title, slug) => {
        expect(slugOf(title)).toBe(slug);
    });

    it('keeps long titles short, cutting between words', () => {
        const slug = slugOf(
            'نقشه یکپارچه باغچه‌های آینده شهر و روش آبیاری و هرس پیوسته آن',
        );

        expect(slug.length).toBeLessThanOrEqual(60);
        expect(slug.endsWith('-')).toBe(false);
        expect(slug.startsWith('نقشه-یکپارچه')).toBe(true);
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
        ).toBe('خاک-شناسی-باغچه-های-شهر/سیمای-گلدان-های-شهر.md');
        expect(
            fileForEntry({
                kind: EntryKind.Chapter,
                part: null,
                taken: [],
                title: 'پیش از کاشت',
            }),
        ).toBe('chapters/پیش-از-کاشت.md');
        expect(
            fileForEntry({
                kind: EntryKind.Note,
                part: null,
                taken: [],
                title: 'از خاک تا گلدان',
            }),
        ).toBe('notes/از-خاک-تا-گلدان.md');
    });

    it('never reuses a file name that is taken', () => {
        expect(
            fileForEntry({
                kind: EntryKind.Chapter,
                part: null,
                taken: ['chapters/مبانی.md', 'chapters/مبانی-2.md'],
                title: 'مبانی',
            }),
        ).toBe('chapters/مبانی-3.md');
    });
});

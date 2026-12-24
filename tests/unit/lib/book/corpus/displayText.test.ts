import { describe, expect, it } from 'vitest';

import {
    countOf,
    documentName,
    formatCount,
    quote,
    visibleName,
} from '~/lib/book/corpus/displayText';

describe('countOf', () => {
    it.each([
        [0, '0 documents'],
        [1, '1 document'],
        [1500, '1,500 documents'],
    ])('counts %i documents as %s', (count, expected) => {
        expect(countOf(count, 'document')).toBe(expected);
    });
});

describe('documentName', () => {
    it('shows a file as Drive does: without the extension and with single spaces', () => {
        expect(documentName(' بخش  دوم_.docx')).toBe('بخش دوم_');
        expect(documentName('R16-RC04.docx')).toBe('R16-RC04');
        expect(documentName('اجرای P17-RC04')).toBe('اجرای P17-RC04');
    });
});

describe('visibleName', () => {
    it('marks spaces at either end with ⎵ and every space of a run with ·', () => {
        expect(visibleName(' هلند.docx')).toBe('⎵هلند');
        expect(visibleName('خوشه ۶  .docx')).toBe('خوشه ۶⎵⎵');
        expect(visibleName('فصل دوم      خاک برگ و آبیاری.docx')).toBe(
            'فصل دوم······خاک برگ و آبیاری',
        );
        expect(visibleName(' بخش دوم  مقصد_.docx')).toBe('⎵بخش دوم··مقصد_');
    });

    it('leaves single spaces between words alone', () => {
        expect(visibleName('P06 نسخه تطبیقی_.docx')).toBe('P06 نسخه تطبیقی_');
    });
});

describe('formatCount', () => {
    it.each([
        [0, '0'],
        [999, '999'],
        [60_857, '60,857'],
        [5_927_685, '5,927,685'],
    ])('formats %i as %s', (count, expected) => {
        expect(formatCount(count)).toBe(expected);
    });
});

describe('quote', () => {
    it('wraps Persian text in guillemets', () => {
        expect(quote('هلند')).toBe('«هلند»');
    });
});

import { describe, expect, it } from 'vitest';

import { NULL_CHARACTER } from '~/lib/book/characters';
import { DocumentKind } from '~/lib/book/corpus/enums';
import {
    isResearchId,
    parseResearchDocument,
    researchIdOf,
} from '~/lib/book/research/researchDocument';

import { FINLAND_BODY, researchFixture } from './researchFixtures';

describe('parseResearchDocument', () => {
    it('reads the front matter the import writes and where the body starts', () => {
        const { text } = researchFixture('فنلاند.docx', FINLAND_BODY);

        expect(parseResearchDocument('countries/finland', text)).toEqual({
            body: FINLAND_BODY,
            bodyStartLine: 9,
            id: 'countries/finland',
            kind: DocumentKind.Country,
            source: 'فنلاند.docx',
            title: 'فنلاند',
        });
    });

    it('falls back to the id when the front matter is missing or broken', () => {
        expect(
            parseResearchDocument('rc/p16-rc02', 'متن بدون سربرگ\n'),
        ).toEqual({
            body: 'متن بدون سربرگ\n',
            bodyStartLine: 1,
            id: 'rc/p16-rc02',
            kind: DocumentKind.Unclassified,
            source: null,
            title: 'rc/p16-rc02',
        });
        expect(
            parseResearchDocument(
                'rc/p16-rc02',
                '---\ntitle: [broken\n---\n\nمتن\n',
            ),
        ).toMatchObject({
            body: 'متن\n',
            bodyStartLine: 5,
            title: 'rc/p16-rc02',
        });
    });

    it('keeps a body that starts right after the closing fence', () => {
        expect(
            parseResearchDocument(
                'rc/p16-rc02',
                '---\ntitle: عنوان\nkind: rc\n---\nمتن\n',
            ),
        ).toMatchObject({
            body: 'متن\n',
            bodyStartLine: 5,
            kind: DocumentKind.Rc,
            title: 'عنوان',
        });
    });
});

describe('research ids', () => {
    it.each([
        'rc/p16-rc01',
        'clusters/c01',
        'unclassified/doc-83c6e7e62157c',
        'topics/financial-literacy-japan',
        'manuscripts/part-1-ch-5',
    ])('accepts %j', (id) => {
        expect(isResearchId(id)).toBe(true);
    });

    it.each([
        '',
        'rc',
        'rc/',
        '/rc/p16-rc01',
        'rc/../secrets',
        '../rc/p16-rc01',
        'rc/p16-rc01.md',
        'RC/P16-RC01',
        'rc/p16_rc01',
        'drafts/one',
        'rc/p16/rc01',
        'rc/p16-',
        'rc/-p16',
        'rc/فنلاند',
        `rc/p16${NULL_CHARACTER}`,
        String.raw`rc\p16`,
        `rc/${'a'.repeat(200)}`,
    ])('rejects %j', (id) => {
        expect(isResearchId(id)).toBe(false);
    });

    it('derives the id from a file inside the archive', () => {
        expect(researchIdOf('countries/finland.md')).toBe('countries/finland');
        expect(researchIdOf('INDEX.md')).toBeNull();
        expect(researchIdOf('countries/finland.txt')).toBeNull();
        expect(researchIdOf('../countries/finland.md')).toBeNull();
    });
});

import { describe, expect, it } from 'vitest';

import { NULL_CHARACTER } from '~/lib/book/characters';
import { contentPathOf } from '~/lib/book/editing/contentPath';
import { retitled } from '~/lib/book/editing/retitled';

describe('contentPathOf', () => {
    it.each([
        'content/book/book.yml',
        'content/book/foundations.md',
        'content/book/part-1/portrait.md',
        'content/book/مسئله-شناسی/سیمای-نظام.md',
    ])('allows %s', (file) => {
        expect(contentPathOf(file)).toBe(file);
    });

    it.each([
        '../content/book/x.md',
        'content/book/../secret.md',
        'content/book/./x.md',
        '/content/book/x.md',
        'content/book/x.txt',
        'content/book/BOOK.YML',
        'content/research/x.md',
        'content/book/.draft.md',
        'content/book/a//b.md',
        String.raw`content\book\x.md`,
        `content/book/x${NULL_CHARACTER}.md`,
        `content/book/${'ا'.repeat(300)}.md`,
        'content/book',
        '',
    ])('refuses %j', (file) => {
        expect(contentPathOf(file)).toBeNull();
    });
});

describe('retitled', () => {
    it('replaces the # heading and keeps everything else', () => {
        expect(retitled('# عنوان کهنه\n\nمتن.\n\n## بند\n', 'عنوان تازه')).toBe(
            '# عنوان تازه\n\nمتن.\n\n## بند\n',
        );
    });

    it('ignores headings inside code and adds a title when there is none', () => {
        expect(retitled('```\n# نه\n```\n\nمتن.\n', 'عنوان')).toBe(
            '# عنوان\n\n```\n# نه\n```\n\nمتن.\n',
        );
    });
});

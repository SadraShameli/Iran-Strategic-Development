import { describe, expect, it } from 'vitest';

import { anchorsOf, LinkKind, linksIn } from '~/lib/book/links';
import { parseMarkdownBlocks } from '~/lib/book/markdown';

describe('linksIn', () => {
    it('finds links and images with their targets', () => {
        expect(
            linksIn('[یک](#خاک) ![دو](a.png "باغ") [سه](<a b.md>) [چهار]()'),
        ).toEqual([
            { kind: LinkKind.Link, target: '#خاک' },
            { kind: LinkKind.Image, target: 'a.png' },
            { kind: LinkKind.Link, target: 'a b.md' },
            { kind: LinkKind.Link, target: '' },
        ]);
    });

    it('ignores code, escaped brackets and brackets without an address', () => {
        expect(
            linksIn(
                String.raw`\`[کد](x)\` \[نه](x) [فقط کروشه] (پرانتز)`.replaceAll(
                    '\\`',
                    '`',
                ),
            ),
        ).toEqual([]);
    });
});

describe('anchorsOf', () => {
    it('names every heading as GitHub does, numbering the same titles', () => {
        const blocks = parseMarkdownBlocks(
            '# خاک، برگ!\n\nمتن\n\n## Soil Mix\n\n## Soil Mix\n',
        );

        expect(anchorsOf(blocks)).toEqual(
            new Set(['soil-mix', 'soil-mix-1', 'خاک-برگ']),
        );
    });
});

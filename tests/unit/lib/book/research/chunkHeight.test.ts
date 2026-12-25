import { describe, expect, it } from 'vitest';

import type { ResearchChunk } from '~/lib/book/research/researchLayout';

import { chunkHeight } from '~/lib/book/research/chunkHeight';
import { layoutResearchDocument } from '~/lib/book/research/researchLayout';

function chunkOf(body: string): ResearchChunk {
    const [chunk] = layoutResearchDocument(body, 1).chunks;
    if (!chunk) throw new Error('no chunk');
    return chunk;
}

const row = (cell: string) =>
    chunkHeight(chunkOf(`| الف | ب |\n| --- | --- |\n| ${cell} | ب |`), 720);

describe('chunkHeight', () => {
    it('grows when the column gets narrower', () => {
        const text = chunkOf('واژه '.repeat(400));

        expect(chunkHeight(text, 360)).toBeGreaterThan(
            chunkHeight(text, 720) * 1.8,
        );
    });

    it('gives a short paragraph one line with its margin', () => {
        expect(chunkHeight(chunkOf('کوتاه'), 720)).toBe(48);
    });

    it('takes the highest cell of each table row', () => {
        expect(row('واژه '.repeat(60))).toBeGreaterThan(row('واژه'));
    });
});

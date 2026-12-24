import { describe, expect, it } from 'vitest';

import { reverseGlyphText } from '~/lib/book/pdf/cmapOrder';

const CMAP = `beginbfchar
<0001> <0644>
<0002> <06440627>
<0003> <200C062F>
<0004> <00200041>
endbfchar
beginbfrange
<0010> <0012> <06440627>
endbfrange`;

describe('reverseGlyphText', () => {
    it('reverses the letters of glyphs that stand for several Arabic characters and drops the half-space that pdf.js would discard', () => {
        const result = reverseGlyphText(CMAP);

        expect(result).toContain('<0002> <06270644>');
        expect(result).toContain('<0003> <062F>');
    });

    it('leaves single letters, Latin text and ranges alone', () => {
        const result = reverseGlyphText(CMAP);

        expect(result).toContain('<0001> <0644>');
        expect(result).toContain('<0004> <00200041>');
        expect(result).toContain('<0010> <0012> <06440627>');
    });

    it('reports nothing to do when no glyph needs it', () => {
        expect(
            reverseGlyphText('beginbfchar\n<0001> <0644>\nendbfchar'),
        ).toBeNull();
    });
});

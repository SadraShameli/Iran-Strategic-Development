import { describe, expect, it } from 'vitest';

import { linkTexts } from '~/components/book/viewer/linkTexts';

const text = (id: string) => ({ id, type: 'content' });
const area = (id: string) => ({ id, type: 'annotation' });

describe('linkTexts', () => {
    it('finds the texts of a link, also inside its label', () => {
        const entry = {
            children: [
                { children: [text('mc1')], role: 'Lbl' },
                text('mc2'),
                text('mc3'),
                area('660R'),
            ],
            role: 'Link',
        };
        const tree = {
            children: [{ children: [entry], role: 'TOCI' }, text('mc4')],
            role: 'Root',
        };

        expect(linkTexts(tree)).toEqual(
            new Map([['660R', ['mc1', 'mc2', 'mc3']]]),
        );
    });

    it('gives every area of a link the whole text', () => {
        const link = {
            children: [text('mc1'), area('1R'), text('mc2'), area('2R')],
            role: 'Link',
        };

        expect(linkTexts({ children: [link], role: 'P' })).toEqual(
            new Map([
                ['1R', ['mc1', 'mc2']],
                ['2R', ['mc1', 'mc2']],
            ]),
        );
    });
});

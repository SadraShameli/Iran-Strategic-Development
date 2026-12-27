import { describe, expect, it } from 'vitest';

import { isolated } from '~/lib/i18n/bidi';
import { textParts } from '~/lib/i18n/textParts';

describe('textParts', () => {
    it('finds the Persian names in an English sentence', () => {
        const name = `${isolated('Chapter 6')}: ${isolated('خاک و آب')}`;

        expect(textParts(`Moved “${isolated(name)}”.`)).toEqual([
            { isPersian: false, text: 'Moved “' },
            { isPersian: false, text: 'Chapter 6' },
            { isPersian: false, text: ': ' },
            { isPersian: true, text: 'خاک و آب' },
            { isPersian: false, text: '”.' },
        ]);
    });

    it('keeps a Persian title with a foreign word in one piece', () => {
        expect(textParts('PISA و مدرسه‌های ایران')).toEqual([
            { isPersian: true, text: 'PISA و مدرسه‌های ایران' },
        ]);
        expect(textParts('')).toEqual([]);
    });
});

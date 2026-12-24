import { describe, expect, it } from 'vitest';

import {
    describeError,
    isQueryError,
    withoutQuery,
} from '~/server/describeError';

const QUERY =
    'Failed query: insert into "book_file" values ($1)\nparams: متن محرمانه';

describe('describeError', () => {
    it('names the error, its code and everything that caused it', () => {
        const refused = Object.assign(new Error('connect refused'), {
            code: 'ECONNREFUSED',
        });

        expect(
            describeError(new TypeError('no answer', { cause: refused })),
        ).toBe(
            'TypeError: no answer; caused by Error ECONNREFUSED: connect refused',
        );
    });

    it('never tells the text of a query or its values', () => {
        const error = new Error(QUERY, { cause: new Error('disk full') });

        expect(describeError(error)).toBe(
            'Error: A database query failed; caused by Error: disk full',
        );
        expect(withoutQuery(`Import: ${QUERY}`)).toBe(
            'Import: A database query failed',
        );
        expect(isQueryError(error)).toBe(true);
        expect(isQueryError(new Error('disk full'))).toBe(false);
    });

    it('copes with errors that cause each other and with values that are no error', () => {
        const first = new Error('first');
        const second = new Error('second', { cause: first });
        Object.defineProperty(first, 'cause', { value: second });

        expect(describeError(first)).toBe(
            'Error: first; caused by Error: second',
        );
        expect(describeError('text')).toBe('Unknown error');
        expect(describeError(null)).toBe('Unknown error');
    });
});

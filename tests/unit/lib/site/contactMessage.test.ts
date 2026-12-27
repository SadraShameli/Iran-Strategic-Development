import { describe, expect, it } from 'vitest';

import { MESSAGE_LIMIT, NAME_LIMIT } from '~/lib/site/contactLimits';
import { contactMessageSchema } from '~/lib/site/contactMessage';

const CONTROL_CHARACTER = '\u{0}';
const MESSAGE = {
    email: 'reader@example.org',
    message: 'سلام\nیک پرسش دارم.',
    name: 'خواننده',
};

function isValid(overrides: Partial<typeof MESSAGE>): boolean {
    return contactMessageSchema.safeParse({ ...MESSAGE, ...overrides }).success;
}

describe('contactMessageSchema', () => {
    it('tidies the edges of every field and keeps the lines of the message', () => {
        expect(
            contactMessageSchema.parse({
                email: ' reader@example.org ',
                message: `  ${MESSAGE.message}\n`,
                name: ' خواننده ',
            }),
        ).toEqual(MESSAGE);
    });

    it.each([
        ['a blank name', { name: ' ' }],
        ['a name of two lines', { name: 'a\nBcc: b' }],
        ['a name with a control character', { name: `a${CONTROL_CHARACTER}b` }],
        ['a long name', { name: 'a'.repeat(NAME_LIMIT + 1) }],
        ['a blank message', { message: ' \n ' }],
        ['a long message', { message: 'a'.repeat(MESSAGE_LIMIT + 1) }],
        ['an address without a domain', { email: 'reader' }],
        ['two addresses', { email: 'a@example.org, b@example.org' }],
        [
            'an address of two lines',
            { email: 'a@example.org\nBcc: b@example.org' },
        ],
        ['a long address', { email: `${'a'.repeat(250)}@example.org` }],
    ])('refuses %s', (_, overrides) => {
        expect(isValid(overrides)).toBe(false);
    });

    it('accepts the longest name and message', () => {
        expect(
            isValid({
                message: 'a'.repeat(MESSAGE_LIMIT),
                name: 'a'.repeat(NAME_LIMIT),
            }),
        ).toBe(true);
    });
});

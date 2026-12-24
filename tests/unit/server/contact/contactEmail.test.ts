import { describe, expect, it } from 'vitest';

import { contactEmailHtml } from '~/server/contact/ContactEmail';

const SITE = 'https://book.example.org';
const MESSAGE = {
    email: 'reader@example.org',
    message: 'خط نخست\n<b>دو</b>',
    name: 'خواننده <i>',
};

const html = await contactEmailHtml(MESSAGE, SITE);

describe('contactEmailHtml', () => {
    it('is a Persian page that reads from right to left', () => {
        expect(html).toMatch(/<html[^>]*dir="rtl"[^>]*lang="fa"/u);
        expect(html).toMatch(/<table[^>]*dir="rtl"/u);
    });

    it('shows who wrote and keeps the lines of the message', () => {
        expect(html).toContain('href="mailto:reader@example.org"');
        expect(html).toContain('خط نخست\n&lt;b&gt;دو&lt;/b&gt;');
        expect(html).toContain('white-space:pre-wrap');
    });

    it('breaks long words, so a link fits on a phone', () => {
        expect(html.match(/word-break:break-word/gu)).toHaveLength(3);
    });

    it('never lets a visitor add markup', () => {
        expect(html).not.toContain('<b>دو');
        expect(html).not.toContain('خواننده <i>');
    });

    it('lets the message and the name choose their own direction', () => {
        expect(html.match(/dir="auto"/gu)).toHaveLength(2);
    });

    it('loads the logo from the site and links to it', () => {
        expect(html).toContain(`src="${SITE}/apple-touch-icon.png"`);
        expect(html).toContain(`href="${SITE}/"`);
    });

    it('turns every class into styles, because mail programs drop classes', () => {
        expect(html).not.toMatch(/\sclass="/u);
        expect(html).toContain('background-color:rgb(244,244,245)');
    });
});

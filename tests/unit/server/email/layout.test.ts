import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { createElement } from 'react';
import { describe, expect, it } from 'vitest';

import { MailButton } from '~/server/email/mail-button';
import { MailCode } from '~/server/email/mail-code';
import { MailLayout } from '~/server/email/mail-layout';
import { renderMail } from '~/server/email/render-mail';
import { Written } from '~/server/email/written';

const FOLDER = path.join(import.meta.dirname, '../../../../src/server/email');
const OWN_FILES = new Set(['mail.ts', 'rules.ts', 'theme.tsx']);
const COLOR = /#[\da-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(/iu;
const LOOK = /className=["']/u;
const PAINTED =
    /<(?!body|hr|td)(?<tag>\w+)(?<rest>[^>]*style="[^"]*(?:[;"]|-)color:rgb[^>]*)>/gu;
const NIGHT = /<style>(?<rules>@media[\s\S]*?)<\/style>/u;

function mailIn(direction: 'ltr' | 'rtl', language: string) {
    const children = [
        createElement(Written, {
            className: 'text-ink',
            key: 'words',
            text: 'First <b>line</b>\n\nThird line',
        }),
        createElement(MailButton, {
            children: 'Open',
            href: 'https://book.example.org/open',
            key: 'button',
        }),
        createElement(MailCode, {
            code: '123456',
            key: 'code',
            note: 'Ten minutes',
            prompt: 'Your code',
        }),
    ];
    return renderMail(
        createElement(MailLayout, {
            children,
            details: { site: 'https://book.example.org' },
            direction,
            language,
            preview: 'A short look',
            title: 'A title',
        }),
    );
}

const { html, text } = await mailIn('rtl', 'fa');

describe('the shared layout', () => {
    it.each([
        ['rtl', 'fa'],
        ['ltr', 'nl'],
    ] as const)(
        'reads %s in the language %s everywhere',
        async (direction, language) => {
            const mail = await mailIn(direction, language);
            const place = `dir="${direction}" lang="${language}"`;

            expect(mail.html).toContain(`<html ${place}`);
            expect(mail.html).toMatch(new RegExp(`<body[^>]* ${place}`, 'u'));
            expect(mail.html).toMatch(new RegExp(`<td ${place}`, 'u'));
            expect(mail.html).not.toContain('lang="en"');
            expect(mail.html.match(/<table[^>]*dir="[^"]*"/gu)).toSatisfy(
                (tables: readonly string[]) =>
                    tables.length > 2 &&
                    tables.every((table) =>
                        table.endsWith(`dir="${direction}"`),
                    ),
            );
        },
    );

    it('has a colour of the night for everything that has a colour', () => {
        const night = NIGHT.exec(html)?.groups?.rules ?? '';
        const painted = [...html.matchAll(PAINTED)];

        expect(painted.length).toBeGreaterThan(8);
        for (const [element = ''] of painted) {
            const names = /class="(?<names>[^"]*)"/u.exec(element)?.groups
                ?.names;
            expect(names, element).toBeDefined();
            for (const name of names?.split(' ') ?? []) {
                expect(night).toContain(`.${name}{`);
            }
        }
        expect(html).toContain('content="light dark" name="color-scheme"');
    });

    it('lets no mail app make links of numbers, dates and addresses', () => {
        expect(html).toContain(
            'content="telephone=no, date=no, address=no, email=no" name="format-detection"',
        );
    });

    it('has a plain text with the same words and the address of the button', () => {
        expect(text).toContain('First <b>line</b>\n\nThird line');
        expect(text).toContain('Open https://book.example.org/open');
        expect(text).toMatch(/Your code\s+123456\s+Ten minutes/u);
        expect(text).not.toMatch(/<table|@media|A short look/u);
    });

    it('takes the rules of a project for its plain text', async () => {
        const mail = await renderMail(createElement('b', null, 'Short'), [
            { format: 'skip', selector: 'b' },
        ]);

        expect(mail.text).toBe('');
    });

    it('never lets what a person wrote become part of the page', () => {
        expect(html).toContain('First &lt;b&gt;line&lt;/b&gt;<br/><br/>Third');
        expect(html).not.toContain('<b>line');
    });
});

describe('the shared files', () => {
    it('leave every colour, letter and corner to the theme', async () => {
        const files = await readdir(FOLDER);
        const shared = files.filter((name) => !OWN_FILES.has(name));
        const sources = await Promise.all(
            shared.map((name) => readFile(path.join(FOLDER, name), 'utf8')),
        );

        expect(shared).toContain('mail-layout.tsx');
        for (const [place, source] of sources.entries()) {
            expect(source, shared[place]).not.toMatch(COLOR);
            expect(source, shared[place]).not.toMatch(LOOK);
        }
    });
});

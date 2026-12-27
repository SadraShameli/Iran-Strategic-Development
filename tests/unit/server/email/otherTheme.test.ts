import { createElement } from 'react';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const LETTERS = "@font-face{font-family:'Garden';src:url(";
const OTHER = {
    Foot: () => createElement('p', {}, 'At the foot'),
    theme: {
        colors: { leaf: { day: '#0f5132', night: '#a3cfbb' } },
        looks: {
            body: 'bg-leaf',
            button: 'text-leaf',
            card: '',
            code: '',
            codeBox: '',
            codeNote: '',
            codePrompt: '',
            column: 'max-w-[480px]',
            page: 'bg-white dark:bg-black',
        },
        style: ({ site }: { readonly site: string }) =>
            `${LETTERS}'${site}/garden.woff2')}`,
        tailwind: {},
    },
    Top: ({ title }: { readonly title: string }) =>
        createElement('h1', { className: 'text-leaf' }, title),
};

let html = '';

beforeAll(async () => {
    vi.resetModules();
    vi.doMock('~/server/email/theme', () => OTHER);
    const { MailLayout } = await import('~/server/email/mail-layout');
    const { renderMail } = await import('~/server/email/render-mail');
    const mail = await renderMail(
        createElement(MailLayout, {
            children: 'Words',
            details: { site: 'https://garden.example.org' },
            direction: 'ltr',
            language: 'en',
            preview: 'Words',
            title: 'A garden',
        }),
    );
    ({ html } = mail);
});

afterAll(() => {
    vi.doUnmock('~/server/email/theme');
    vi.resetModules();
});

it('takes every colour, letter, head and foot from the theme beside it', () => {
    expect(html).toContain(
        `${LETTERS}'https://garden.example.org/garden.woff2')}</style>`,
    );
    expect(html).toContain('.text-leaf{color:rgb(163,207,187)!important}');
    expect(html).toContain('<h1 class="text-leaf"');
    expect(html).toContain('At the foot');
    expect(html).toContain('max-width:480px');
    expect(html).toMatch(/dark_bg-black[^}]*background-color:rgb\(0,0,0\)/u);
    expect(html).not.toMatch(/Vazirmatn|24,24,27/u);
});

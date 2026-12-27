import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepPage, restorePage } from '~/lib/i18n/keptPage';

const VIEWPORT = 800;

function field(name: string): HTMLInputElement | null {
    return document.querySelector(`[name="${CSS.escape(name)}"]`);
}

describe('the page a reader keeps when the language changes', () => {
    const scrollTo = vi.fn<(place: ScrollToOptions) => void>();

    function box(element: Element | null, top: number, height: number): void {
        if (!element) throw new Error('no such block');
        vi.spyOn(element, 'getBoundingClientRect').mockImplementation(
            () => new DOMRect(0, top - scrollY, 1000, height),
        );
    }

    function show(heights: readonly number[]): void {
        document.body.innerHTML = `
            <main>
                <section id="hero"></section>
                <section id="school"><div id="verbs"></div><div id="evening"></div></section>
            </main>
            <div id="closing"></div>`;
        const [hero = 0, verbs = 0, evening = 0, closing = 0] = heights;
        box(document.querySelector('#hero'), 0, hero);
        box(document.querySelector('#school'), hero, verbs + evening);
        box(document.querySelector('#verbs'), hero, verbs);
        box(document.querySelector('#evening'), hero + verbs, evening);
        box(
            document.querySelector('#closing'),
            hero + verbs + evening,
            closing,
        );
        vi.spyOn(
            document.documentElement,
            'scrollHeight',
            'get',
        ).mockReturnValue(hero + verbs + evening + closing);
    }

    beforeEach(() => {
        vi.stubGlobal('innerHeight', VIEWPORT);
        vi.stubGlobal('scrollY', 0);
        scrollTo.mockImplementation(({ top }) => {
            vi.stubGlobal('scrollY', top);
        });
        vi.stubGlobal('scrollTo', scrollTo);
        Object.defineProperty(document, 'fonts', {
            configurable: true,
            value: { ready: Promise.resolve() },
        });
        history.replaceState(null, '', '/en');
        sessionStorage.clear();
    });

    afterEach(() => {
        Reflect.deleteProperty(document, 'fonts');
        document.body.replaceChildren();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        scrollTo.mockReset();
    });

    it('comes back to the same part of the same block', () => {
        show([1000, 3000, 600, 900]);
        vi.stubGlobal('scrollY', 4300);
        expect(keepPage('/en')).not.toBeNull();

        show([1200, 3000, 800, 900]);
        restorePage();

        expect(scrollTo).toHaveBeenCalledWith({
            behavior: 'instant',
            top: 4600,
        });
    });

    it('stays at the top for a reader at the top', () => {
        show([1000, 3000, 600, 900]);
        expect(keepPage('/en')).not.toBeNull();

        restorePage();

        expect(scrollTo).toHaveBeenCalledWith({ behavior: 'instant', top: 0 });
    });

    it('measures again with the fonts, unless the reader has moved on', async () => {
        show([1000, 3000, 600, 900]);
        vi.stubGlobal('scrollY', 1000);
        keepPage('/en');
        show([1100, 3000, 600, 900]);
        restorePage();
        show([1150, 3000, 600, 900]);
        await document.fonts.ready;
        expect(scrollY).toBe(1150);

        keepPage('/en');
        restorePage();
        scrollTo.mockClear();
        vi.stubGlobal('scrollY', 2000);
        await document.fonts.ready;
        expect(scrollTo).not.toHaveBeenCalled();
    });

    it('has no place to keep on a page that does not scroll', () => {
        show([VIEWPORT, 0, 0, 0]);

        expect(keepPage('/en')).toBeNull();
        restorePage();

        expect(scrollTo).not.toHaveBeenCalled();
    });

    it('sees nothing of a page that stays in the background', () => {
        const left = document.createElement('main');
        left.innerHTML = '<div><input data-kept name="email" /></div>';
        const hidden = [left, ...left.querySelectorAll('*')];
        for (const element of hidden) {
            Object.defineProperty(element, 'getClientRects', {
                value: () => [],
            });
        }
        show([1000, 3000, 600, 900]);
        document.body.prepend(left);
        const typed = document.createElement('input');
        typed.dataset.kept = '';
        typed.name = 'email';
        typed.value = 'reader@example.org';
        document.querySelector('#hero')?.append(typed);
        vi.stubGlobal('scrollY', 1300);

        expect(keepPage('/en')).toEqual({ block: 3, passed: 0.1 });
        typed.value = '';
        restorePage();

        expect(typed.value).toBe('reader@example.org');
        expect(left.querySelector('input')?.value).toBe('');
        expect(scrollTo).toHaveBeenCalledWith({
            behavior: 'instant',
            top: 1300,
        });
    });

    it('brings typed text along once, and only marked fields', () => {
        const form = `
            <input data-kept name="name" /><textarea data-kept name="message"></textarea>
            <input name="password" />`;
        document.body.innerHTML = form;
        for (const name of ['name', 'message', 'password']) {
            const input = field(name);
            if (input) input.value = `my ${name}`;
        }
        keepPage('/en');
        expect(JSON.stringify(sessionStorage)).not.toContain('my password');

        document.body.innerHTML = form;
        restorePage();
        expect(
            ['name', 'message', 'password'].map((name) => field(name)?.value),
        ).toEqual(['my name', 'my message', '']);

        document.body.innerHTML = form;
        restorePage();
        expect(field('name')?.value).toBe('');
    });

    it.each([
        '{"pathname":"/en"}',
        '{"pathname":"/en","texts":{}}',
        '{"pathname":"/en","place":null,"texts":["mine"]}',
        '{"pathname":"/en","place":[1,2],"texts":{}}',
        '{"pathname":"/en","place":{"block":0},"texts":{}}',
        '["/en"]',
        '{"pathname":"/en","place":{"block":"0"},"texts":{}}',
        '{"pathname":"/en","place":null,"texts":{"name":7}}',
        'null',
        'broken',
    ])('leaves the page alone after an entry it cannot read: %s', (stored) => {
        document.body.innerHTML = '<input data-kept name="name" value="mine">';
        sessionStorage.setItem('kept-page', stored);

        expect(() => {
            restorePage();
        }).not.toThrow();
        expect(field('name')?.value).toBe('mine');
        expect(scrollTo).not.toHaveBeenCalled();
        expect(sessionStorage).toHaveLength(0);
    });

    it('forgets what was meant for another page', () => {
        show([1000, 3000, 600, 900]);
        vi.stubGlobal('scrollY', 1500);
        keepPage('/nl');

        restorePage();

        expect(scrollTo).not.toHaveBeenCalled();
        expect(sessionStorage).toHaveLength(0);
    });
});

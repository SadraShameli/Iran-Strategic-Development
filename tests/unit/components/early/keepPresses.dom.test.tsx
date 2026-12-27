import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepPresses } from '~/components/early/keepPresses';
import { MISSING_PART_ID, PRESSES_READY } from '~/components/early/missingPart';

const LONGEST_WAIT = 20_000;
const PAUSES = [1000, 2000, 4000];
const SCRIPT = '/_next/static/chunks/page.js';

describe('presses before the page has its code', () => {
    let listeners = new AbortController();
    let fetched: string[] = [];
    const done = vi.fn<(id: string) => void>();
    const reload = vi.fn();

    function part(markup: string): HTMLElement {
        document.body.insertAdjacentHTML('beforeend', markup);
        const element = document.body.lastElementChild;
        if (!(element instanceof HTMLElement)) throw new Error('no part');
        if (element instanceof HTMLInputElement) return element;
        element.addEventListener('click', (event) => {
            event.preventDefault();
            done(element.id);
        });
        return element;
    }

    function press(
        element: Element | null,
        keys: MouseEventInit = {},
    ): MouseEvent {
        const event = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            ...keys,
        });
        Object.defineProperty(event, 'isTrusted', { value: true });
        element?.dispatchEvent(event);
        return event;
    }

    function start(): void {
        document.dispatchEvent(new Event(PRESSES_READY));
        vi.advanceTimersByTime(10);
    }

    function breakScript(tellLoader = vi.fn()): void {
        const script = document.createElement('script');
        script.type = 'text/plain';
        script.src = SCRIPT;
        script.addEventListener('error', tellLoader);
        document.body.append(script);
        script.dispatchEvent(new Event('error'));
        expect(script.isConnected).toBe(false);
    }

    function breakForGood(tellLoader = vi.fn()): void {
        for (const pause of PAUSES) {
            breakScript(tellLoader);
            vi.advanceTimersByTime(pause);
        }
        expect(tellLoader).not.toHaveBeenCalled();
        breakScript(tellLoader);
    }

    function message(): HTMLElement | null {
        return document.querySelector<HTMLElement>(`#${MISSING_PART_ID}`);
    }

    beforeEach(() => {
        vi.useFakeTimers();
        listeners = new AbortController();
        for (const target of [globalThis, document]) {
            const listen = target.addEventListener.bind(target);
            vi.spyOn(target, 'addEventListener').mockImplementation(
                (type: string, listener: unknown, options?: unknown) => {
                    if (typeof listener !== 'function') return;
                    listen(type, listener as EventListener, {
                        ...(typeof options === 'object' ? options : {}),
                        signal: listeners.signal,
                    });
                },
            );
        }
        fetched = [];
        vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
            for (const node of nodes) {
                if (node instanceof HTMLScriptElement) {
                    fetched.push(node.getAttribute('src') ?? '');
                }
            }
        });
        document.body.innerHTML = `<div hidden id="${MISSING_PART_ID}"><button data-reload type="button">Reload</button><button data-close type="button">Close</button></div>`;
        keepPresses({
            missingPartId: MISSING_PART_ID,
            readyEvent: PRESSES_READY,
        });
    });

    afterEach(() => {
        listeners.abort();
        vi.clearAllTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        vi.useRealTimers();
        document.body.replaceChildren();
        done.mockReset();
        reload.mockReset();
    });

    it('are done once the code is there, each only once', () => {
        const menu = part('<button id="menu">Menu</button>');
        const opened = vi.fn();
        menu.addEventListener('pointerdown', opened);
        press(menu);
        press(menu);
        expect(done).not.toHaveBeenCalled();

        start();

        expect(opened).toHaveBeenCalledTimes(1);
        expect(done).toHaveBeenCalledExactlyOnceWith('menu');
    });

    describe('on a part that gets its code later than the page', () => {
        let answers = (_: EventTarget | null) => false;

        beforeEach(() => {
            answers = () => false;
            document.addEventListener(
                'pointercancel',
                (event) => {
                    if (!answers(event.target)) event.stopPropagation();
                },
                { capture: true },
            );
        });

        it('ask without the number of a real pointer', () => {
            const asked: number[] = [];
            document.addEventListener(
                'pointercancel',
                ({ pointerId }) => {
                    asked.push(pointerId);
                },
                { capture: true },
            );
            start();

            press(part('<button id="search">Search</button>'));

            expect(new Set(asked)).toEqual(new Set([-1]));
        });

        it('wait for that part', () => {
            press(part('<button id="search">Search</button>'));

            start();
            vi.advanceTimersByTime(2000);
            expect(done).not.toHaveBeenCalled();

            answers = () => true;
            vi.advanceTimersByTime(100);
            expect(done).toHaveBeenCalledExactlyOnceWith('search');
        });

        it('are kept too when the page itself is ready already', () => {
            start();
            const search = part('<button id="search">Search</button>');
            press(search);
            vi.advanceTimersByTime(2000);
            expect(done).not.toHaveBeenCalled();

            answers = () => true;
            vi.advanceTimersByTime(100);
            expect(done).toHaveBeenCalledExactlyOnceWith('search');

            done.mockReset();
            press(search);
            expect(done).toHaveBeenCalledExactlyOnceWith('search');
        });

        it('are kept too when the page itself came later than 20 seconds', () => {
            vi.advanceTimersByTime(LONGEST_WAIT);
            start();

            press(part('<button id="search">Search</button>'));
            expect(message()?.hidden).toBe(true);
            answers = () => true;
            vi.advanceTimersByTime(100);

            expect(done).toHaveBeenCalledExactlyOnceWith('search');
        });

        it('are done in whole when the part got its code while the button was down', () => {
            start();
            const menu = part('<button id="menu">Menu</button>');
            const down = new PointerEvent('pointerdown', { bubbles: true });
            Object.defineProperty(down, 'isTrusted', { value: true });
            menu.dispatchEvent(down);
            const opened = vi.fn();
            menu.addEventListener('pointerdown', opened);
            answers = () => true;

            press(menu);
            vi.advanceTimersByTime(100);

            expect(opened).toHaveBeenCalledTimes(1);
            expect(done).toHaveBeenCalledExactlyOnceWith('menu');
        });

        it('open nothing over what opened at once meanwhile', () => {
            const late = part(
                '<button aria-haspopup="menu" id="part">Part</button>',
            );
            const theme = part('<button id="theme">Theme</button>');
            answers = (target) => target !== late && target !== theme;
            start();
            press(late);
            press(theme);

            press(part('<button aria-haspopup="menu" id="menu">Menu</button>'));
            answers = () => true;
            vi.advanceTimersByTime(100);

            expect(done.mock.calls.flat()).toEqual(['menu', 'theme']);
        });

        it('say after 20 seconds that this part is missing', () => {
            press(part('<button id="search">Search</button>'));
            start();
            expect(message()?.hidden).toBe(true);

            vi.advanceTimersByTime(LONGEST_WAIT + 100);

            expect(message()?.hidden).toBe(false);
            expect(done).not.toHaveBeenCalled();
        });
    });

    it('are done in their turn, a link after the press before it', () => {
        const link = part('<a href="#plan" id="plan">Plan</a>');
        press(part('<button id="theme">Theme</button>'));
        press(link);
        expect(done).not.toHaveBeenCalled();

        start();

        expect(done.mock.calls.flat()).toEqual(['theme', 'plan']);
    });

    it('open only the last of what opens, in sight, and lose no other press', () => {
        const shown = vi
            .spyOn(HTMLElement.prototype, 'scrollIntoView')
            .mockImplementation(function show(this: HTMLElement) {
                done(`${this.id} in sight`);
            });
        vi.stubGlobal('matchMedia', (screen: string) => ({
            matches: screen === '(phone)',
        }));
        for (const markup of [
            '<button aria-haspopup="menu" id="menu">Menu</button>',
            '<button data-opens="(phone)" id="drawer">Sidebar</button>',
            '<button data-opens="(desk)" id="sidebar">Sidebar</button>',
            '<button id="theme">Theme</button>',
            '<button aria-haspopup="menu" id="account">Account</button>',
            '<button id="part" role="combobox">Part</button>',
        ]) {
            press(part(markup));
        }

        start();

        expect(done.mock.calls.flat()).toEqual([
            'sidebar',
            'theme',
            'part in sight',
            'part',
        ]);
        expect(shown).toHaveBeenCalledExactlyOnceWith({
            behavior: 'instant',
            block: 'nearest',
        });
    });

    it('leave a link alone while nothing waits', () => {
        press(part('<a href="#plan" id="plan">Plan</a>'));

        expect(done).toHaveBeenCalledExactlyOnceWith('plan');
    });

    it('send a form that was filled in, but open nothing over what a person writes', () => {
        const form = part(
            '<form id="form" method="post"><input name="name"><button type="submit">Send</button></form>',
        );
        press(part('<button id="menu">Menu</button>'));
        press(form.querySelector('button'));
        form.querySelector('input')?.focus();

        start();

        expect(done.mock.calls.flat()).toEqual(['form']);
    });

    it('never touch what is typed', () => {
        part('<input id="name">');
        const typed = new KeyboardEvent('keydown', {
            bubbles: true,
            cancelable: true,
            key: 'a',
        });
        document.querySelector('#name')?.dispatchEvent(typed);

        expect(typed.defaultPrevented).toBe(false);
    });

    it('say after 20 seconds that a part is missing, and at each press after that', () => {
        const menu = part('<button id="menu">Menu</button>');
        press(menu);
        vi.advanceTimersByTime(LONGEST_WAIT - 1);
        expect(message()?.hidden).toBe(true);
        vi.advanceTimersByTime(1);
        expect(message()?.hidden).toBe(false);

        press(message()?.querySelector('[data-close]') ?? null);
        expect(message()?.hidden).toBe(true);
        press(menu);
        expect(message()?.hidden).toBe(false);
        expect(done).not.toHaveBeenCalled();
    });

    it('take a script that did not arrive away and ask again with patience', () => {
        part('<div aria-busy="true"></div>');

        breakScript();
        vi.advanceTimersByTime(999);
        expect(fetched).toEqual([]);
        vi.advanceTimersByTime(1);
        expect(fetched).toEqual([SCRIPT]);

        breakScript();
        vi.advanceTimersByTime(1999);
        expect(fetched).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(fetched).toEqual([SCRIPT, SCRIPT]);
        expect(message()?.hidden).toBe(true);
    });

    it('make one plan for a script, however often it is missed meanwhile', () => {
        breakScript();
        breakScript();
        breakScript();

        vi.advanceTimersByTime(1000);
        expect(fetched).toEqual([SCRIPT]);
        vi.advanceTimersByTime(10_000);
        expect(fetched).toEqual([SCRIPT]);
    });

    it('tell the loader of a lost script only when nobody asks again', () => {
        const tellLoader = vi.fn();

        breakForGood(tellLoader);

        expect(tellLoader).toHaveBeenCalledTimes(PAUSES.length + 1);
        expect(fetched).toHaveLength(PAUSES.length);
    });

    it('fetch a style that did not arrive again, in its own place', () => {
        const link = document.createElement('link');
        link.dataset.precedence = 'next';
        link.setAttribute('href', '/_next/static/chunks/page.css');
        document.body.append(link, document.createElement('hr'));
        link.rel = 'stylesheet';

        link.dispatchEvent(new Event('error'));
        globalThis.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(999);
        expect(link.isConnected).toBe(true);
        vi.advanceTimersByTime(1);

        expect(link.isConnected).toBe(false);
        const styles = document.querySelectorAll('link[rel="stylesheet"]');
        expect(styles).toHaveLength(1);
        expect(styles[0]?.nextElementSibling?.tagName).toBe('HR');
        expect(styles[0]?.getAttribute('data-precedence')).toBe('next');
    });

    describe('scripts from before anybody listened', () => {
        const CHUNKS = '/_next/static/chunks';

        function listenLate(
            entries: Record<string, readonly Record<string, number>[]>,
        ): void {
            for (const name of Object.keys(entries)) {
                const script = document.createElement('script');
                script.type = 'text/plain';
                script.src = `${CHUNKS}/${name}`;
                document.body.append(script);
            }
            vi.spyOn(performance, 'getEntriesByName').mockImplementation(
                (address) =>
                    (entries[address.split('/').at(-1) ?? ''] ?? []) as never,
            );
            keepPresses({
                missingPartId: MISSING_PART_ID,
                readyEvent: PRESSES_READY,
            });
        }

        const standing = () =>
            [...document.querySelectorAll('script')].map(({ src }) =>
                src.split('/').at(-1),
            );

        it('are fetched again where the browser says that they failed', () => {
            listenLate({
                'broken.js': [{ responseStatus: 502 }],
                'dropped.js': [{ responseStatus: 0 }],
                'whole.js': [{ responseStatus: 0 }, { responseStatus: 200 }],
            });
            vi.advanceTimersByTime(1000);

            expect(fetched).toEqual([
                `${CHUNKS}/broken.js`,
                `${CHUNKS}/dropped.js`,
            ]);
            expect(standing()).toEqual(['whole.js']);
        });

        it('are fetched again once the page has loaded where the browser knows nothing of them', () => {
            listenLate({ 'dropped.js': [], 'whole.js': [{}] });
            expect(fetched).toEqual([]);

            globalThis.dispatchEvent(new Event('load'));
            vi.advanceTimersByTime(1000);

            expect(fetched).toEqual([`${CHUNKS}/dropped.js`]);
            expect(standing()).toEqual(['whole.js']);
        });

        it('stay when they are for old browsers only, which this one never fetches', () => {
            const script = document.createElement('script');
            script.type = 'text/plain';
            script.noModule = true;
            script.src = `${CHUNKS}/polyfills.js`;
            document.body.append(script);
            listenLate({});

            globalThis.dispatchEvent(new Event('load'));
            vi.advanceTimersByTime(1000);

            expect(fetched).toEqual([]);
            expect(standing()).toEqual(['polyfills.js']);
        });

        it('stay when they come from the cache of a browser that gives no size and no status', () => {
            const fromCache = { decodedBodySize: 0, transferSize: 0 };
            listenLate({ 'whole.js': [fromCache] });

            globalThis.dispatchEvent(new Event('load'));
            vi.advanceTimersByTime(1000);

            expect(fetched).toEqual([]);
            expect(standing()).toEqual(['whole.js']);
        });
    });

    it('say that a part is missing where the page stands as a grey shape', () => {
        const shape = part('<div aria-busy="true"></div>');

        breakForGood();
        expect(message()?.hidden).toBe(false);

        start();
        expect(message()?.hidden).toBe(false);
        shape.remove();
        start();
        expect(message()?.hidden).toBe(true);
    });

    it('leave a script that fails later to the part that asked for it', () => {
        part('<div aria-busy="true"></div>');
        start();
        const tellLoader = vi.fn();
        const script = document.createElement('script');
        script.type = 'text/plain';
        script.src = SCRIPT;
        script.addEventListener('error', tellLoader);
        document.body.append(script);

        script.dispatchEvent(new Event('error'));
        vi.advanceTimersByTime(10_000);

        expect(tellLoader).toHaveBeenCalledTimes(1);
        expect(fetched).toEqual([]);
        expect(message()?.hidden).toBe(true);
    });

    it('say it as soon as the page is there when a script failed before that', () => {
        breakForGood();
        expect(message()?.hidden).toBe(true);

        part('<div aria-busy="true"></div>');
        globalThis.dispatchEvent(new Event('DOMContentLoaded'));

        expect(message()?.hidden).toBe(false);
    });

    it('say nothing about a slow line or on a page that can be read', () => {
        part('<div aria-busy="true"></div>');
        vi.advanceTimersByTime(LONGEST_WAIT);
        expect(message()?.hidden).toBe(true);

        document.querySelector('[aria-busy]')?.remove();
        breakForGood();

        expect(message()?.hidden).toBe(true);
    });

    it.each([
        ['', false],
        ['سلام', true],
    ])(
        'ask before a reload that would lose what is written ("%s": %s)',
        (text, isHeld) => {
            vi.stubGlobal('location', { reload });
            part('<textarea id="message"></textarea>');
            const field = document.querySelector('textarea');
            if (field) field.value = text;

            press(message()?.querySelector('[data-reload]') ?? null);

            expect(reload).toHaveBeenCalledTimes(1);
            const leaving = new Event('beforeunload', { cancelable: true });
            globalThis.dispatchEvent(leaving);
            expect(leaving.defaultPrevented).toBe(isHeld);
        },
    );
});

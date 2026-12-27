import type { EditorView } from '@codemirror/view';
import type { JSHandle, Page } from '@playwright/test';

import { editHref, expect } from './support';

type Change = (scene: Scene, before: Editing) => Promise<string>;

interface Editing {
    readonly from: number;
    readonly text: string;
    readonly to: number;
}

interface Scene {
    readonly canCompose: boolean;
    readonly page: Page;
    readonly random: Random;
    readonly saved: string[];
    readonly view: JSHandle<EditorView>;
}

const SHA = 'c'.repeat(64);
const FATHA = '\u{64E}';
const HALF_SPACE = '\u{200C}';
const HAMZA_ABOVE = '\u{654}';
const LEFT_TO_RIGHT_MARK = '\u{200E}';
const NO_BREAK_SPACE = '\u{A0}';
const RIGHT_TO_LEFT_MARK = '\u{200F}';
const ZERO_WIDTH_JOINER = '\u{200D}';
const INVISIBLE_SIGNS: Readonly<Record<string, string>> = {
    fatha: FATHA,
    'half-space': HALF_SPACE,
    'hamza above': HAMZA_ABOVE,
    joiner: ZERO_WIDTH_JOINER,
    'left-to-right mark': LEFT_TO_RIGHT_MARK,
    'no-break space': NO_BREAK_SPACE,
    'right-to-left mark': RIGHT_TO_LEFT_MARK,
};
const STEPS_IN_ROUND = 70;
const MOST_UNDOS = 200;
const STILL_PRESSES = 5;

const EVERY_MARK = String.raw`# باغ

یک **دو** و *سه* و 3 \* 4\
سطر **پنجم**
## بخش **مهم** ##
بند ~~خط~~ دیگر

> **نقل
> قول** دوم
>
> سوم

1. مورد **یکم**
2. مورد دوم
12. مورد دوازدهم
- نقطه *یک*
  - تو در تو
- [پیوند](https://example.org)

| الف | ب |
| --- | --- |
| **ج** | 12 |

English **bold** line و می${HALF_SPACE}رود
پایان`;

const EDGES = [
    '1. باغ سبز',
    '12. باغ سبز',
    '- باغ سبز',
    '## باغ سبز',
    '> باغ سبز',
    'باغ سبز 12',
    'باغ سبز و green',
];

const SHORT_TEXTS = [
    'یک **دو** سه\n## بخش\nته',
    '> نقل\n1. یک\n2. دو\n- سه',
    'یک\\\nدو 3 \\* 4\nسه',
    '| a | ب |\n| - | - |\n| c | د |',
];

const TYPED = ['ا', 'می', 'a', '1', ' ', 'ب.', '*', '«x»', '-', '#', '>', '|'];
const COMPOSED = ['سلام', 'é', 'ab', `می${HALF_SPACE}شود`];
const PASTED = ['چسب **شده**', 'یک\nدو', `می${HALF_SPACE}شود`];

class Random {
    #state: number;

    constructor(seed: number) {
        this.#state = seed;
    }

    below(limit: number): number {
        this.#state = (this.#state * 16_807) % 2_147_483_647;
        return this.#state % limit;
    }

    pick<Value>(values: readonly Value[]): Value {
        const value = values[this.below(values.length)];
        if (value === undefined) throw new Error('Nothing to pick from.');
        return value;
    }
}

const CHANGES: Readonly<Record<string, Change>> = {
    bold: async ({ page, random }, { text }) => {
        await page.keyboard.press(
            random.pick(['ControlOrMeta+b', 'ControlOrMeta+i']),
        );
        const { text: after } = await editingIn(page);
        expect(after.replaceAll('*', '')).toBe(text.replaceAll('*', ''));
        return after;
    },
    click: async ({ page, random, view }, { text }) => {
        const place = await placeIn(view, random);
        await page.mouse.click(place.x, place.y, {
            clickCount: 1 + random.below(3),
        });
        return text;
    },
    compose: async ({ canCompose, page, random }, before) => {
        if (!canCompose) return before.text;
        const words = random.pick(COMPOSED);
        await compose(page, words);
        return replaced(before, words);
    },
    cut: async ({ page }, before) => {
        if (before.from === before.to) return before.text;
        await sendClipboard(page, 'cut', '');
        return replaced(before, '');
    },
    drag: async ({ random, view }, { from, text, to }) => {
        if (from === to) return text;
        const place = await placeIn(view, random);
        const target = await view.evaluate((editor, point) => {
            const { contentDOM } = editor;
            const dataTransfer = new DataTransfer();
            const send = (type: string) => {
                contentDOM.dispatchEvent(
                    new DragEvent(type, {
                        bubbles: true,
                        cancelable: true,
                        clientX: point.x,
                        clientY: point.y,
                        dataTransfer,
                    }),
                );
            };
            send('dragstart');
            const position = editor.posAtCoords(point, false);
            send('drop');
            send('dragend');
            return position;
        }, place);
        const moved = text.slice(from, to);
        if (target <= from) {
            return (
                text.slice(0, target) +
                moved +
                text.slice(target, from) +
                text.slice(to)
            );
        }
        return target >= to
            ? text.slice(0, from) +
                  text.slice(to, target) +
                  moved +
                  text.slice(target)
            : text;
    },
    erase: async ({ page, random }, before) => {
        if (before.from === before.to) return before.text;
        await page.keyboard.press(random.pick(['Backspace', 'Delete']));
        return replaced(before, '');
    },
    insert: async ({ page, random }, before) => {
        const words = random.pick(TYPED);
        await page.keyboard.insertText(words);
        return replaced(before, words);
    },
    move: async ({ page, random }, { text }) => {
        const key = random.pick([
            'ArrowLeft',
            'ArrowRight',
            'ArrowUp',
            'ArrowDown',
            'Home',
            'End',
        ]);
        await page.keyboard.press(random.pick([key, `Shift+${key}`]));
        return text;
    },
    paste: async ({ page, random }, before) => {
        const words = random.pick(PASTED);
        await sendClipboard(page, 'paste', words);
        return replaced(before, words);
    },
    select: async ({ random, view }, { text }) => {
        const anchor = random.below(text.length + 1);
        const wanted = anchor + random.below(121) - 60;
        const head = Math.max(0, Math.min(text.length, wanted));
        await select(view, anchor, head);
        return text;
    },
    type: async ({ page, random }, before) => {
        const words = random.pick(TYPED);
        await page.keyboard.type(words);
        return replaced(before, words);
    },
};

const ORDER = [
    'select',
    'type',
    'click',
    'type',
    'select',
    'insert',
    'move',
    'compose',
    'select',
    'erase',
    'paste',
    'click',
    'cut',
    'select',
    'drag',
    'bold',
] as const;

export async function composeBesideSigns(
    page: Page,
    engine: string,
): Promise<void> {
    const { view } = await openScene(page, engine, '', 1);
    for (const [name, sign] of Object.entries(INVISIBLE_SIGNS)) {
        const text = `باغ می${sign}رود`;
        const at = text.indexOf(sign);
        const caret = afterLetterWithSigns(text, at);
        for (const [from, to, words, place = from] of [
            [at, at, 'سلام', caret],
            [at - 2, at, 'سلام'],
            [at + 1, at + 1, 'سلام'],
            [at, at, `${sign}ها`],
        ] as const) {
            await showText(view, text);
            await select(view, from, to);
            await compose(page, words);
            const step = `${words} at ${String(from)} to ${String(to)}, ${name}`;
            const target = { from: place, text, to: Math.max(place, to) };
            await expectText(page, replaced(target, words), step);
            await page.keyboard.press('ControlOrMeta+z');
            await expectText(page, text, `${step}, undone`);
        }
    }
}

export async function composeOverSigns(
    page: Page,
    engine: string,
): Promise<void> {
    const { view } = await openScene(page, engine, EVERY_MARK, 1);
    for (const selected of [
        'یک **دو** و *س',
        '~~خ',
        ' قول*',
        '1. مورد **یکم*',
        '- [پیوند](https://e',
        '**ج** | 12',
        '* line',
    ]) {
        const from = EVERY_MARK.indexOf(selected);
        const to = from + selected.length;
        await select(view, from, to);
        await compose(page, 'سلام');
        await expectText(
            page,
            replaced({ from, text: EVERY_MARK, to }, 'سلام'),
            `over ${selected}`,
        );
        await page.keyboard.press('ControlOrMeta+z');
        await expectText(page, EVERY_MARK, `over ${selected}, undone`);
    }
}

export async function editAtRandom(
    page: Page,
    engine: string,
    seed: number,
): Promise<void> {
    const scene = await openScene(page, engine, EVERY_MARK, seed);
    await select(scene.view, 0, 0);
    let before = await editingIn(page);
    for (let index = 0; index < STEPS_IN_ROUND; index += 1) {
        const name = scene.random.pick(ORDER);
        const change = CHANGES[name];
        if (change === undefined) throw new Error(`No change ${name}.`);
        const expected = await change(scene, before);
        await expectText(
            page,
            expected,
            `step ${String(index)}, ${name}, seed ${String(seed)}, ${String(before.from)} to ${String(before.to)}`,
        );
        before = await editingIn(page);
    }

    const { text } = before;
    await pressUntilStill(page, 'ControlOrMeta+z');
    await expectText(page, EVERY_MARK, 'everything undone');
    await pressUntilStill(page, 'ControlOrMeta+Shift+Z');
    await expectText(page, text, 'everything done again');

    if (text === EVERY_MARK) return;
    await page.keyboard.press('ControlOrMeta+s');
    await expect.poll(() => scene.saved.at(-1)).toBe(text);
}

export async function jumpToLineEdges(
    page: Page,
    engine: string,
): Promise<void> {
    const { view } = await openScene(page, engine, EDGES.join('\n'), 1);
    let start = 0;
    for (const line of EDGES) {
        const end = start + line.length;
        const words = start + line.indexOf('باغ');
        await select(view, end - 1, end - 1);
        for (const [key, position] of [
            ['Home', words],
            ['Home', start],
            ['End', end],
            ['Home', words],
        ] as const) {
            await page.keyboard.press(key);
            const { from, to } = await editingIn(page);
            expect({ from, key, line, to }).toEqual({
                from: position,
                key,
                line,
                to: position,
            });
        }
        start = end + 1;
    }
}

export async function typeOverEverySelection(
    page: Page,
    engine: string,
): Promise<void> {
    const { view } = await openScene(page, engine, '', 1);
    for (const text of SHORT_TEXTS) {
        for (let from = 0; from < text.length; from += 1) {
            for (let to = from + 1; to <= text.length; to += 1) {
                await showText(view, text);
                const isBackward = (from + to) % 2 === 1;
                await select(
                    view,
                    isBackward ? to : from,
                    isBackward ? from : to,
                );
                await page.keyboard.insertText('ژ');
                await expectText(
                    page,
                    replaced({ from, text, to }, 'ژ'),
                    `${String(from)} to ${String(to)} in ${JSON.stringify(text)}`,
                );
            }
        }
    }
}

function afterLetterWithSigns(text: string, position: number): number {
    const segments = new Intl.Segmenter('fa').segment(text);
    const start = segments.containing(position)?.index;
    return start === undefined || start === position
        ? position
        : start + (segments.containing(position)?.segment.length ?? 0);
}

async function compose(page: Page, words: string): Promise<void> {
    const session = await page.context().newCDPSession(page);
    for (let length = 1; length <= words.length; length += 1) {
        await session.send('Input.imeSetComposition', {
            selectionEnd: length,
            selectionStart: length,
            text: words.slice(0, length),
        });
    }
    await session.send('Input.insertText', { text: words });
    await session.detach();
}

async function editingIn(page: Page): Promise<Editing> {
    return page.locator('.cm-content').evaluate((content) => {
        const { view } = (
            content as unknown as { cmTile: { view: EditorView } }
        ).cmTile;
        const { doc, selection } = view.state;
        const { from, to } = selection.main;
        return { from, text: doc.toString(), to };
    });
}

async function expectText(
    page: Page,
    expected: string,
    step: string,
): Promise<void> {
    await expect
        .poll(
            () =>
                page.locator('.cm-content').evaluate((content) => {
                    const { view } = (
                        content as unknown as { cmTile: { view: EditorView } }
                    ).cmTile;
                    const lines = content.querySelectorAll('.cm-line');
                    return {
                        onPage: Array.from(
                            lines,
                            (line) => line.textContent,
                        ).join('\n'),
                        text: view.state.doc.toString(),
                    };
                }),
            { message: step },
        )
        .toEqual({ onPage: expected, text: expected });
}

async function openScene(
    page: Page,
    engine: string,
    text: string,
    seed: number,
): Promise<Scene> {
    const file = 'content/book/typing-safety.md';
    const saved: string[] = [];
    await page.route(
        (url) => url.pathname === '/api/book/content',
        async (route) => {
            const request = route.request();
            if (request.method() === 'PUT') {
                const body = request.postDataJSON() as { text: string };
                saved.push(body.text);
            }
            await route.fulfill({
                json: { file, sha256: SHA, text: saved.at(-1) ?? text },
            });
        },
    );
    await page.setViewportSize({ height: 1600, width: 860 });
    await page.goto(editHref(file));
    await page.locator('.cm-content').click();
    await page.waitForFunction(() => document.fonts.status === 'loaded');
    const view = await page
        .locator('.cm-content')
        .evaluateHandle(
            (content) =>
                (content as unknown as { cmTile: { view: EditorView } }).cmTile
                    .view,
        );
    return {
        canCompose: engine === 'chromium',
        page,
        random: new Random(seed),
        saved,
        view,
    };
}

async function placeIn(
    view: JSHandle<EditorView>,
    random: Random,
): Promise<{ x: number; y: number }> {
    const box = await view.evaluate(({ contentDOM, scrollDOM }) => {
        const lines = [...contentDOM.querySelectorAll('.cm-line')];
        const { left, top, width } = contentDOM.getBoundingClientRect();
        const frame = scrollDOM.getBoundingClientRect();
        const { bottom } = lines.at(-1)?.getBoundingClientRect() ?? {
            bottom: top,
        };
        return {
            bottom: Math.min(bottom, frame.bottom, innerHeight),
            left,
            top: Math.max(top, frame.top),
            width,
        };
    });
    return {
        x: box.left + 20 + random.below(Math.floor(box.width) - 40),
        y: box.top + 30 + random.below(Math.floor(box.bottom - box.top) - 40),
    };
}

async function pressUntilStill(page: Page, key: string): Promise<void> {
    let { text } = await editingIn(page);
    let same = 0;
    for (
        let count = 0;
        count < MOST_UNDOS && same < STILL_PRESSES;
        count += 1
    ) {
        await page.keyboard.press(key);
        const after = await editingIn(page);
        same = after.text === text ? same + 1 : 0;
        ({ text } = after);
    }
}

function replaced({ from, text, to }: Editing, insert: string): string {
    return text.slice(0, from) + insert + text.slice(to);
}

async function select(
    view: JSHandle<EditorView>,
    anchor: number,
    head: number,
): Promise<void> {
    await view.evaluate(
        (editor, selection) => {
            editor.focus();
            editor.dispatch({ selection });
        },
        { anchor, head },
    );
}

async function sendClipboard(
    page: Page,
    type: 'cut' | 'paste',
    words: string,
): Promise<void> {
    await page.locator('.cm-content').evaluate(
        (content, event) => {
            const clipboardData = new DataTransfer();
            if (event.words !== '') {
                clipboardData.setData('text/plain', event.words);
            }
            content.dispatchEvent(
                new ClipboardEvent(event.type, {
                    bubbles: true,
                    cancelable: true,
                    clipboardData,
                }),
            );
        },
        { type, words },
    );
}

async function showText(
    view: JSHandle<EditorView>,
    text: string,
): Promise<void> {
    await view.evaluate((editor, insert) => {
        editor.dispatch({
            changes: { from: 0, insert, to: editor.state.doc.length },
            selection: { anchor: 0 },
        });
    }, text);
}

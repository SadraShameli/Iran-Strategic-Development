import type { Page } from '@playwright/test';

import { Locale } from '~/lib/i18n/Locale';
import { localizedPath } from '~/lib/i18n/localePath';

import { expect, test, VISITOR } from './support';

const HEIGHT = 900;
const WIDTHS = [640, 768, 900, 1024, 1100, 1280];
export const EVERY_WIDTH = [320, 390, ...WIDTHS, 1440];
const LONGEST_AND_OTHER_WAY = [Locale.Dutch, Locale.Persian];
const PUBLIC_PAGES = ['/', '/contact', '/privacy', '/login'];
const PRIVATE_PAGES = ['/dashboard', '/book', '/edit', '/research', '/search'];
const softly = expect.configure({ soft: true });

export function tryWidths(
    letters: number,
    widths: readonly number[] = WIDTHS,
): void {
    test.use({ viewport: { height: HEIGHT, width: 1280 } });

    test.describe('for a visitor', () => {
        test.use({ storageState: VISITOR });
        tryPages(PUBLIC_PAGES, letters, widths);
    });
    tryPages(PRIVATE_PAGES, letters, widths);
}

function pushedOut(page: Page): Promise<number> {
    return page.evaluate(() => {
        const { clientWidth, scrollWidth } = document.documentElement;
        return Math.max(0, scrollWidth - clientWidth - 1);
    });
}

function textsOverEachOther(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        interface Line {
            readonly box: DOMRect;
            readonly layer: Element | undefined;
            readonly owner: Element;
        }
        const aroundOf = (element: Element) => {
            const around: Element[] = [];
            for (
                let one: Element | null = element;
                one;
                one = one.parentElement
            ) {
                around.push(one);
            }
            return around;
        };
        const seenOf = (line: DOMRect, around: readonly Element[]) => {
            let { bottom, left, right, top } = line;
            for (const one of around) {
                const { overflowX, overflowY } = getComputedStyle(one);
                const own = one.getBoundingClientRect();
                if (overflowX !== 'visible') {
                    left = Math.max(left, own.left);
                    right = Math.min(right, own.right);
                }
                if (overflowY !== 'visible') {
                    top = Math.max(top, own.top);
                    bottom = Math.min(bottom, own.bottom);
                }
            }
            return new DOMRect(left, top, right - left, bottom - top);
        };
        const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
        );
        const lines: Line[] = [];
        for (let text = walker.nextNode(); text; text = walker.nextNode()) {
            const owner = text.parentElement;
            if (
                !owner ||
                !text.textContent?.trim() ||
                owner.closest(
                    'svg, [aria-hidden=true], [role=img], script, style',
                ) ||
                !owner.checkVisibility({
                    opacityProperty: true,
                    visibilityProperty: true,
                })
            ) {
                continue;
            }
            const around = aroundOf(owner);
            if (around.some((one) => one.matches('.sr-only'))) continue;
            const layer = around.find((one) =>
                ['absolute', 'fixed', 'sticky'].includes(
                    getComputedStyle(one).position,
                ),
            );
            const range = document.createRange();
            range.selectNodeContents(text);
            for (const line of range.getClientRects()) {
                const box = seenOf(line, around);
                if (box.width > 1 && box.height > 1) {
                    lines.push({ box, layer, owner });
                }
            }
        }
        const nameOf = ({ owner }: Line) =>
            owner.textContent.trim().slice(0, 40);
        const sorted = lines.toSorted(
            (one, other) => one.box.top - other.box.top,
        );
        const found = new Set<string>();
        for (const [index, one] of sorted.entries()) {
            for (const other of sorted.slice(index + 1)) {
                if (other.box.top >= one.box.bottom) break;
                if (one.owner === other.owner || one.layer !== other.layer) {
                    continue;
                }
                const across =
                    Math.min(one.box.right, other.box.right) -
                    Math.max(one.box.left, other.box.left);
                const down =
                    Math.min(one.box.bottom, other.box.bottom) - other.box.top;
                const least = Math.min(one.box.height, other.box.height) / 2;
                if (across > 1 && down > least) {
                    found.add(`${nameOf(one)} | ${nameOf(other)}`);
                }
            }
        }
        return [...found];
    });
}

function tryPage(
    path: string,
    letters: number,
    widths: readonly number[],
): void {
    test(`${path} has room for its columns with letters of ${String(letters)} pixels`, async ({
        page,
    }) => {
        test.slow();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(path);
        await expect(page.locator('main')).toBeVisible();
        await expect(page.locator('main .appear-late')).toHaveCount(0);
        await expect(page.locator('html')).toHaveCSS(
            'font-size',
            `${String(letters)}px`,
        );
        for (const width of widths) {
            await page.setViewportSize({ height: HEIGHT, width });
            const where = `${path} at ${String(width)}`;
            await softly
                .poll(() => pushedOut(page), {
                    message: `Too wide: ${where}`,
                })
                .toBe(0);
            await softly
                .poll(() => textsOverEachOther(page), {
                    message: `Texts over each other: ${where}`,
                })
                .toEqual([]);
        }
    });
}

function tryPages(
    paths: readonly string[],
    letters: number,
    widths: readonly number[],
): void {
    for (const locale of LONGEST_AND_OTHER_WAY) {
        for (const path of paths) {
            tryPage(localizedPath(path, locale), letters, widths);
        }
    }
}

import type { Locator, Page } from '@playwright/test';
import { LONG_RESEARCH_IDS } from '~tests/stubs/sampleBook';

import { expect, untilStill } from './support';

const [LARGEST] = LONG_RESEARCH_IDS;
const START_PX = 3000;
const WIDTHS = [1000, 700, 390, 1000, 1440];

export async function keepTheLineWhileResizing(page: Page): Promise<void> {
    await page.setViewportSize({ height: 900, width: 1440 });
    await page.goto(`/en/research?doc=${LARGEST}`);
    const reader = page.locator('[data-slot="research-scroll"]');
    await expect(reader.locator('h3, h4').first()).toBeVisible({
        timeout: 30_000,
    });
    await reader.evaluate((box, top) => {
        box.scrollTop = top;
    }, START_PX);
    await expect
        .poll(() =>
            page.evaluate(() => JSON.stringify(globalThis.history.state)),
        )
        .toContain('"reader"');
    const line = await firstLine(reader);
    expect(line).toMatch(/^line-\d+$/u);

    for (const width of WIDTHS) {
        await page.setViewportSize({ height: 900, width });
        await expect.poll(() => firstLine(reader)).toBe(line);
        await untilStill(reader);
        expect(await firstLine(reader)).toBe(line);
    }
}

function firstLine(reader: Locator): Promise<string | undefined> {
    return reader.evaluate((box) => {
        const { top } = box.getBoundingClientRect();
        return [...box.querySelectorAll('[id^="line-"]')].find(
            (line) => line.getBoundingClientRect().bottom > top + 1,
        )?.id;
    });
}

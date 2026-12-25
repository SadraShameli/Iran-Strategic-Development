import { devices } from '@playwright/test';

import { test } from './support';
import {
    editAtRandom,
    jumpToLineEdges,
    typeOverEverySelection,
} from './typingSafety';

test.use(devices['Desktop Safari']);
test.describe.configure({ timeout: 300_000 });

test('typing over any selection replaces that selection and nothing else', async ({
    browserName,
    page,
}) => {
    await typeOverEverySelection(page, browserName);
});

test('Home and End stop at the words and at the edges of a line', async ({
    browserName,
    page,
}) => {
    await jumpToLineEdges(page, browserName);
});

for (const seed of [11, 12, 13, 14, 15, 16]) {
    test(`random editing keeps every other character, seed ${String(seed)}`, async ({
        browserName,
        page,
    }) => {
        await editAtRandom(page, browserName, seed);
    });
}

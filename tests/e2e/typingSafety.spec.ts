import { test } from './support';
import {
    composeBesideSigns,
    composeOverSigns,
    editAtRandom,
    jumpToLineEdges,
    SHORT_TEXTS,
    typeOverEverySelection,
} from './typingSafety';

test.describe.configure({ timeout: 300_000 });

for (const [name, text] of Object.entries(SHORT_TEXTS)) {
    test(`typing over any selection in ${name} replaces that selection and nothing else`, async ({
        browserName,
        page,
    }) => {
        await typeOverEverySelection(page, browserName, text);
    });
}

test('Home and End stop at the words and at the edges of a line', async ({
    browserName,
    page,
}) => {
    await jumpToLineEdges(page, browserName);
});

test('an input method leaves the signs beside its words alone', async ({
    browserName,
    page,
}) => {
    await composeBesideSigns(page, browserName);
});

test('an input method replaces a selection that crosses signs', async ({
    browserName,
    page,
}) => {
    await composeOverSigns(page, browserName);
});

for (const seed of [11, 12, 13, 14, 15, 16]) {
    test(`random editing keeps every other character, seed ${String(seed)}`, async ({
        browserName,
        page,
    }) => {
        await editAtRandom(page, browserName, seed);
    });
}

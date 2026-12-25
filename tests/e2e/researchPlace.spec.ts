import { keepTheLineWhileResizing } from './researchPlace';
import { test } from './support';

test('a long document stays at the line that is read when the window changes', async ({
    page,
}) => {
    await keepTheLineWhileResizing(page);
});

import { devices } from '@playwright/test';

import { keepTheLineWhileResizing } from './researchPlace';
import { test } from './support';

test.use(devices['Desktop Safari']);

test('a long document stays at the line that is read when the window changes', async ({
    page,
}) => {
    await keepTheLineWhileResizing(page);
});

import { expect, it, vi } from 'vitest';

vi.mock('~/components/front/scene/geography', () => {
    throw new Error('The outlines of the maps belong to the drawing.');
});

it('starts the story without the outlines of the maps', async () => {
    await expect(import('~/components/front/StoryLoop')).resolves.toBeDefined();
});

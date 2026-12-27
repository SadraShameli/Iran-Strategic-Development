import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goTo } from '~tests/stubs/addressBar';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';
import { fakeBookServer } from '~tests/unit/components/editor/fakeBookServer';
import { sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    seededSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { ChapterTable } from '~/components/overview/ChapterTable';
import { EntryKind } from '~/lib/book/snapshot';

vi.mock('next/navigation', async () => import('~tests/stubs/addressBar'));

const NOW = Date.parse('2026-10-10T08:00:00.000Z');
const { parts } = sampleSnapshot();
const PARTS_ONLY = sampleSnapshot({
    chapters: [],
    entries: parts.map(({ number }) => ({ kind: EntryKind.Part, number })),
    notes: [],
});

describe('ChapterTable of a book with only parts', () => {
    let view: Mounted | undefined;

    beforeEach(() => {
        goTo('');
    });

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    async function render(snapshot = PARTS_ONLY): Promise<HTMLElement> {
        const { api } = fakeBookServer();
        const client = await seededSnapshotClient(snapshot);
        view = mount(
            <EditingProvider api={api}>
                <WithSnapshot client={client}>
                    <StructureDialogsProvider>
                        <ChapterTable now={NOW} snapshot={snapshot} />
                    </StructureDialogsProvider>
                </WithSnapshot>
            </EditingProvider>,
        );
        return view.container;
    }

    it.each(['', '?chapters-sort=title'])(
        'shows every part with its menu at "%s"',
        async (search) => {
            goTo(search);
            const page = await render();
            const rows = [...page.querySelectorAll(':scope tbody tr')];

            expect(rows).toHaveLength(parts.length);
            for (const [index, part] of parts.entries()) {
                expect(textOf(rows[index])).toContain(part.title);
                expect(rows[index]?.querySelector('button')).not.toBeNull();
            }
        },
    );

    it('says that nothing matches a search', async () => {
        goTo('?chapters-q=tomato');
        const page = await render();

        expect(page.querySelector('table')).toBeNull();
        expect(textOf(page)).toContain('Nothing found');
    });

    it('still says that a book without parts is empty', async () => {
        const page = await render(
            sampleSnapshot({ chapters: [], entries: [], notes: [], parts: [] }),
        );

        expect(page.querySelector('table')).toBeNull();
        expect(textOf(page)).toContain('No chapters yet');
        expect(textOf(page.querySelector('button'))).toBe('Add');
    });
});

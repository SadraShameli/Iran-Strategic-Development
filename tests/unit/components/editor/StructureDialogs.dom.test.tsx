import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    textOf,
} from '~tests/unit/components/dom';
import { MANIFEST_SHA, sampleSnapshot } from '~tests/unit/components/fixtures';
import {
    controlledSnapshotClient,
    WithSnapshot,
} from '~tests/unit/components/seededSnapshot';

import type { SnapshotClient } from '~/components/snapshot/SnapshotClient';

import { EditingProvider } from '~/components/editor/EditingProvider';
import { EntryActions } from '~/components/editor/EntryActions';
import { structureDialog } from '~/components/editor/LazyStructureDialog';
import { StructureDialogsProvider } from '~/components/editor/StructureDialogs';
import { Button } from '~/components/ui/button';
import { useSnapshot } from '~/hooks/useSnapshot';
import { type BookNode, bookStructure } from '~/lib/book/editing/bookStructure';
import { identityKeys, identityOf } from '~/lib/book/editing/entryIdentity';
import { type BookSnapshot, EntryKind } from '~/lib/book/snapshot';

import { fakeBookServer, type SentRequest } from './fakeBookServer';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

const VISION = 'file:content/book/part-2/vision.md';
const REORDERED_SHA = 'e'.repeat(64);

function everyNode(nodes: readonly BookNode[]): BookNode[] {
    return nodes.flatMap((node) =>
        node.kind === EntryKind.Part ? [node, ...node.children] : [node],
    );
}

function posted(sent: readonly SentRequest[]): SentRequest | undefined {
    return sent.find((request) => request.method === 'POST');
}

function removeButton(): HTMLButtonElement | null {
    return (
        [
            ...document.body.querySelectorAll<HTMLButtonElement>(
                ':scope [role="alertdialog"] button',
            ),
        ].find((button) => textOf(button) === 'Take out of the book') ?? null
    );
}

function VisionActions() {
    const { snapshot } = useSnapshot();
    if (!snapshot) return null;
    const structure = bookStructure(snapshot);
    const keys = identityKeys(structure);
    const vision = everyNode(structure).find(
        (node) => identityOf(node) === VISION,
    );
    return vision ? (
        <EntryActions
            key={keys.get(vision)}
            node={vision}
            structure={structure}
        >
            <Button aria-label="More actions">⋯</Button>
        </EntryActions>
    ) : null;
}

function withChapterBeforeVision(snapshot: BookSnapshot): BookSnapshot {
    const chapters = snapshot.chapters.map((chapter) =>
        chapter.number >= 6
            ? { ...chapter, number: chapter.number + 1 }
            : chapter,
    );
    return {
        ...snapshot,
        chapters: [
            ...chapters.filter((chapter) => chapter.number < 6),
            {
                label: 'فصل ششم',
                number: 6,
                pages: { end: 11, start: 11 },
                part: null,
                planned: true,
                sections: [],
                title: 'فصلی تازه',
                words: 0,
            },
            ...chapters.filter((chapter) => chapter.number > 6),
        ],
        entries: snapshot.entries.flatMap((entry) =>
            entry.kind === EntryKind.Chapter && entry.number === 6
                ? [entry, { kind: EntryKind.Chapter, number: 7 }]
                : [
                      entry.kind === EntryKind.Chapter && entry.number > 6
                          ? { ...entry, number: entry.number + 1 }
                          : entry,
                  ],
        ),
        manifestSha: REORDERED_SHA,
    };
}

function withoutVision(snapshot: BookSnapshot): BookSnapshot {
    return {
        ...snapshot,
        chapters: snapshot.chapters.filter((chapter) => chapter.number !== 6),
        entries: snapshot.entries.filter(
            (entry) =>
                !(entry.kind === EntryKind.Chapter && entry.number === 6),
        ),
        manifestSha: REORDERED_SHA,
    };
}

describe('StructureDialogs', () => {
    beforeAll(() => structureDialog.load());

    let view: Mounted | undefined;
    let client: SnapshotClient | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        client?.stop();
        client = undefined;
        document.body.replaceChildren();
    });

    async function openRemoval() {
        const server = fakeBookServer();
        const controlled = await controlledSnapshotClient(sampleSnapshot());
        client = controlled.client;
        view = mount(
            <WithSnapshot client={controlled.client}>
                <EditingProvider api={server.api}>
                    <StructureDialogsProvider>
                        <VisionActions />
                    </StructureDialogsProvider>
                </EditingProvider>
            </WithSnapshot>,
        );
        press(
            document.body.querySelector('[aria-label="More actions"]'),
            'Enter',
        );
        click(
            [
                ...document.body.querySelectorAll<HTMLElement>(
                    ':scope [role="menuitem"]',
                ),
            ].find((item) => textOf(item).startsWith('Take out of the book')) ??
                null,
        );
        return { publish: controlled.publish, sent: server.sent };
    }

    it('removes the entry it was opened for, even after the book reorders', async () => {
        const { publish, sent } = await openRemoval();

        await publish(withChapterBeforeVision(sampleSnapshot()));
        expect(
            textOf(document.body.querySelector('[role="alertdialog"]')),
        ).toContain('پشت‌بام سبز شهر');
        click(removeButton());
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });

        expect(posted(sent)?.body).toEqual({
            entry: { kind: EntryKind.Chapter, number: 6 },
            expect: { file: 'content/book/part-2/vision.md' },
            manifestSha: MANIFEST_SHA,
            op: 'remove',
        });
    });

    it('says when the entry left the book and does not touch anything', async () => {
        const { publish, sent } = await openRemoval();

        await publish(withoutVision(sampleSnapshot()));

        expect(
            textOf(document.body.querySelector('[role="alertdialog"]')),
        ).toContain('no longer in the book');
        expect(removeButton()?.disabled).toBe(true);
        expect(posted(sent)).toBeUndefined();
    });
});

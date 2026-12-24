import { beforeEach, describe, expect, it } from 'vitest';

import {
    type SaveOutcome,
    SaveOutcomeKind,
    type StoredFile,
} from '~/components/editor/BookApi';
import {
    type DraftStorage,
    EditorDrafts,
} from '~/components/editor/EditorDrafts';
import {
    type EditingApi,
    EditorSession,
    SaveAttempt,
    SaveState,
    SessionStatus,
} from '~/components/editor/EditorSession';
import { BookApiError, FailureKind } from '~/components/editor/requestFailure';
import { type BuildInfo, BuildState } from '~/lib/book/snapshot';

const FILE = 'content/book/rooftops/herbs.md';
const SAVED = '# سبزی روی پشت‌بام\n';
const MINE = '# سبزی روی پشت‌بام\n\nریحان به آفتاب نیاز دارد.\n';
const OTHERS = '# سبزی روی پشت‌بام\n\nنعناع سایه را دوست دارد.\n';

class GardenServer implements EditingApi {
    failure: Error | null = null;
    file: null | StoredFile = stored(SAVED);
    isAnswerLost = false;
    gate: Promise<unknown> = Promise.resolve();
    readonly saves: { sha256: null | string; text: string }[] = [];

    build(): Promise<BuildInfo> {
        return Promise.resolve({
            diagnostics: [],
            durationMs: 0,
            finishedAt: '2026-05-01T08:00:00.000Z',
            state: BuildState.Succeeded,
        });
    }

    check(): Promise<[]> {
        return this.failure
            ? Promise.reject(this.failure)
            : Promise.resolve([]);
    }

    async read(): Promise<null | StoredFile> {
        await this.gate;
        if (this.failure) throw this.failure;
        return this.file;
    }

    async save(
        _file: string,
        text: string,
        sha256: null | string,
    ): Promise<SaveOutcome> {
        this.saves.push({ sha256, text });
        await this.gate;
        if (this.failure) throw this.failure;
        if ((this.file?.sha256 ?? null) !== sha256) {
            return { current: this.file, kind: SaveOutcomeKind.Conflict };
        }
        this.file = stored(text);
        if (this.isAnswerLost) throw unreachable();
        return { kind: SaveOutcomeKind.Saved, sha256: this.file.sha256 };
    }
}

class MemoryStorage implements DraftStorage {
    isFull = false;
    readonly values = new Map<string, string>();

    get length(): number {
        return this.values.size;
    }

    getItem(key: string): null | string {
        return this.values.get(key) ?? null;
    }

    key(index: number): null | string {
        return this.values.keys().toArray()[index] ?? null;
    }

    removeItem(key: string): void {
        this.values.delete(key);
    }

    setItem(key: string, value: string): void {
        if (this.isFull) throw new Error('quota exceeded');
        this.values.set(key, value);
    }
}

function closedGate(): {
    readonly open: () => void;
    readonly promise: Promise<unknown>;
} {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    return {
        open: () => {
            resolve(undefined);
        },
        promise,
    };
}

function sessionEnded(): BookApiError {
    return new BookApiError('Sign in.', 401, FailureKind.SignedOut);
}

function stored(text: string): StoredFile {
    return { sha256: `sha of ${text}`, text };
}

function unreachable(): BookApiError {
    return new BookApiError('Failed to fetch', null, FailureKind.Unreachable);
}

describe('text the author typed', () => {
    let server: GardenServer;
    let storage: MemoryStorage;
    let minute: number;

    beforeEach(() => {
        server = new GardenServer();
        storage = new MemoryStorage();
        minute = 0;
    });

    function tab(drafts = new EditorDrafts(storage)): EditorSession {
        return new EditorSession(FILE, server, drafts, () => {
            minute += 1;
            return new Date(Date.UTC(2026, 4, 1, 8, minute));
        });
    }

    async function openTab(drafts?: EditorDrafts): Promise<EditorSession> {
        const session = tab(drafts);
        await session.open();
        return session;
    }

    function keptTexts(): string[] {
        return new EditorDrafts(storage)
            .list(FILE)
            .map(({ draft }) => draft.text);
    }

    describe('in two tabs', () => {
        it('survives a clean tab that is closed after it', async () => {
            const first = await openTab();
            const second = await openTab();
            first.changed(MINE);

            second.rememberDraft();

            expect(keptTexts()).toEqual([MINE]);
        });

        it('survives a clean tab that takes over a newer saved text', async () => {
            const first = await openTab();
            const second = await openTab();
            first.changed(MINE);
            server.file = stored(OTHERS);

            expect(await second.refresh()).toBe(OTHERS);

            expect(keptTexts()).toEqual([MINE]);
        });

        it('is not replaced by what is typed in the other', async () => {
            const first = await openTab();
            const second = await openTab();
            first.changed(MINE);
            second.changed(OTHERS);

            expect(keptTexts()).toEqual([OTHERS, MINE]);
        });

        it('is offered one after the other, the newest first', async () => {
            const first = await openTab();
            const second = await openTab();
            first.changed(MINE);
            second.changed(OTHERS);

            const later = await openTab();
            expect(later.getState()).toMatchObject({
                draft: { text: OTHERS },
                isLocked: true,
                otherDrafts: 1,
            });
            later.discardDraft();
            expect(later.getState()).toMatchObject({
                draft: { text: MINE },
                isLocked: true,
                otherDrafts: 0,
            });
            later.discardDraft();

            expect(later.getState()).toMatchObject({
                draft: null,
                isLocked: false,
            });
            expect(keptTexts()).toEqual([]);
        });

        it('stays kept when another one is restored', async () => {
            const first = await openTab();
            const second = await openTab();
            first.changed(MINE);
            second.changed(OTHERS);

            const later = await openTab();
            later.restoreDraft();

            expect(keptTexts()).toEqual([OTHERS, MINE]);
            await later.save(OTHERS);
            expect(keptTexts()).toEqual([MINE]);
        });

        it('is offered in its newest form while the other tab goes on', async () => {
            const first = await openTab();
            first.changed(OTHERS);
            const second = await openTab();
            first.changed(MINE);

            second.draftsChanged();
            expect(second.getState().draft?.text).toBe(MINE);
            await first.save(MINE);
            second.draftsChanged();

            expect(second.getState()).toMatchObject({
                draft: null,
                isLocked: false,
            });
        });

        it('is not discarded in a form the author never saw', async () => {
            const first = await openTab();
            first.changed(OTHERS);
            const second = await openTab();
            first.changed(MINE);

            second.discardDraft();

            expect(keptTexts()).toEqual([MINE]);
            expect(second.getState().draft?.text).toBe(MINE);
        });

        it('is stored again when the other tab discards it', async () => {
            const first = await openTab();
            first.changed(MINE);
            const second = await openTab();
            second.discardDraft();
            expect(keptTexts()).toEqual([]);

            first.draftsChanged();

            expect(keptTexts()).toEqual([MINE]);
        });
    });

    describe('while it is typed', () => {
        it('is stored without waiting for a pause', async () => {
            const session = await openTab();

            session.changed(MINE);

            expect(keptTexts()).toEqual([MINE]);
        });

        it('is still found under the key of the first release', async () => {
            storage.setItem(
                `editor-draft:${FILE}`,
                JSON.stringify({
                    baseSha: stored(SAVED).sha256,
                    savedAt: '2026-04-30T08:00:00.000Z',
                    text: MINE,
                }),
            );

            const session = await openTab();

            expect(session.restoreDraft()).toBe(MINE);
            expect(keptTexts()).toEqual([MINE]);
        });
    });

    describe('when the browser cannot store it', () => {
        it('is not reported as kept until it is', async () => {
            const session = await openTab();
            storage.isFull = true;
            session.changed(MINE);
            expect(session.getState().isKept).toBe(false);

            storage.isFull = false;
            session.changed(`${MINE}!`);

            expect(session.getState().isKept).toBe(true);
        });

        it('is offered again in the same tab', async () => {
            const drafts = new EditorDrafts(storage);
            const session = await openTab(drafts);
            storage.isFull = true;
            session.changed(MINE);
            expect(drafts.hasUnstored).toBe(true);

            const back = await openTab(drafts);

            expect(back.restoreDraft()).toBe(MINE);
            await back.save(MINE);
            expect(drafts.hasUnstored).toBe(false);
        });

        it('keeps the stored draft when the restored copy does not fit', async () => {
            const first = await openTab();
            first.changed(MINE);
            const second = await openTab();
            storage.isFull = true;

            second.restoreDraft();

            expect(keptTexts()).toEqual([MINE]);
            expect(second.getState().isKept).toBe(false);
        });

        it('is let go only when the author chose to leave without it', async () => {
            const drafts = new EditorDrafts(null);
            const session = await openTab(drafts);
            session.changed(MINE);

            session.abandonDraft();
            session.rememberDraft();
            expect(drafts.hasUnstored).toBe(false);
            session.changed(OTHERS);

            expect(drafts.hasUnstored).toBe(true);
        });
    });

    describe('while it is saved', () => {
        it('is sent once more, not against itself, when saving is asked twice', async () => {
            const session = await openTab();
            const gate = closedGate();
            server.gate = gate.promise;
            session.changed(MINE);
            const first = session.save(MINE);
            session.changed(OTHERS);
            const second = session.save(OTHERS);
            const third = session.save(OTHERS);
            gate.open();

            expect(await Promise.all([first, second, third])).toEqual([
                SaveAttempt.Saved,
                SaveAttempt.Saved,
                SaveAttempt.Saved,
            ]);
            expect(server.saves).toEqual([
                { sha256: stored(SAVED).sha256, text: MINE },
                { sha256: stored(MINE).sha256, text: OTHERS },
            ]);
            expect(session.getState()).toMatchObject({
                conflict: null,
                isDirty: false,
            });
        });

        it('is not sent again when nothing changed since', async () => {
            const session = await openTab();
            const gate = closedGate();
            server.gate = gate.promise;
            session.changed(MINE);
            const saves = [session.save(MINE), session.save(MINE)];
            gate.open();
            await Promise.all(saves);
            await session.save(MINE);

            expect(server.saves).toHaveLength(1);
        });

        it('counts as saved when only the answer was lost', async () => {
            const session = await openTab();
            session.changed(MINE);
            server.isAnswerLost = true;
            expect(await session.save(MINE)).toBe(SaveAttempt.Failed);
            server.isAnswerLost = false;

            expect(await session.save(MINE)).toBe(SaveAttempt.Saved);

            expect(session.getState()).toMatchObject({
                conflict: null,
                isDirty: false,
                save: SaveState.Saved,
            });
        });

        it('goes on from a save whose answer was lost', async () => {
            const session = await openTab();
            session.changed(MINE);
            server.isAnswerLost = true;
            await session.save(MINE);
            server.isAnswerLost = false;
            session.changed(OTHERS);

            expect(await session.save(OTHERS)).toBe(SaveAttempt.Saved);

            expect(server.file?.text).toBe(OTHERS);
        });

        it('sees its own lost save in the next look at the server', async () => {
            const session = await openTab();
            session.changed(MINE);
            server.isAnswerLost = true;
            await session.save(MINE);
            server.isAnswerLost = false;
            session.changed(OTHERS);

            expect(await session.refresh()).toBeNull();

            expect(session.getState()).toMatchObject({
                base: { text: MINE },
                conflict: null,
                isDirty: true,
            });
        });

        it('still asks when someone else saved', async () => {
            const session = await openTab();
            session.changed(MINE);
            server.file = stored(OTHERS);

            expect(await session.save(MINE)).toBe(SaveAttempt.Conflict);
            expect(await session.save(MINE)).toBe(SaveAttempt.Conflict);

            expect(server.saves).toHaveLength(1);
            expect(keptTexts()).toEqual([MINE]);
        });

        it('stays in the conflict with a reason when keeping it fails', async () => {
            const session = await openTab();
            session.changed(MINE);
            server.file = stored(OTHERS);
            await session.save(MINE);
            server.failure = unreachable();

            expect(await session.keepMine(MINE)).toBe(SaveAttempt.Failed);

            expect(session.getState()).toMatchObject({
                conflict: { current: { text: OTHERS } },
                error: { kind: FailureKind.Unreachable },
                isDirty: true,
            });
        });
    });

    describe('while an old version is restored', () => {
        it('is not replaced by the restored text', async () => {
            const session = await openTab();
            const gate = closedGate();
            server.gate = gate.promise;
            server.file = stored(OTHERS);
            const reloading = session.reload();
            session.changed(MINE);
            gate.open();

            expect(await reloading).toBeNull();

            expect(session.getState()).toMatchObject({
                conflict: { current: { text: OTHERS } },
                isDirty: true,
            });
            expect(keptTexts()).toEqual([MINE]);
        });

        it('needs no question when the restored text is the one it began with', async () => {
            const session = await openTab();
            session.changed(MINE);

            expect(await session.reload()).toBeNull();

            expect(session.getState()).toMatchObject({
                conflict: null,
                isDirty: true,
            });
        });
    });

    describe('when the file was deleted', () => {
        it('is offered after the file was closed', async () => {
            const session = await openTab();
            session.changed(MINE);
            server.file = null;
            await session.save(MINE);

            session.takeTheirs();

            expect(session.getState()).toMatchObject({
                draft: { text: MINE },
                isDirty: false,
                status: SessionStatus.Missing,
            });
        });

        it('is offered later and creates the file again', async () => {
            const session = await openTab();
            session.changed(MINE);
            server.file = null;

            const later = await openTab();
            expect(later.getState()).toMatchObject({
                draft: { text: MINE },
                status: SessionStatus.Missing,
            });
            expect(later.restoreDraft()).toBe(MINE);
            expect(later.getState()).toMatchObject({
                isDirty: true,
                status: SessionStatus.Ready,
            });
            await later.save(MINE);

            expect(server.saves).toEqual([{ sha256: null, text: MINE }]);
            expect(later.getState().isDirty).toBe(false);
        });
    });

    describe('when the file cannot be opened', () => {
        it('is mentioned and comes back with the next try', async () => {
            const session = await openTab();
            session.changed(MINE);
            server.failure = unreachable();

            const later = await openTab();
            expect(later.getState()).toMatchObject({
                draft: { text: MINE },
                status: SessionStatus.Failed,
            });
            server.failure = null;

            expect(await later.open()).toBe(SAVED);
            expect(later.getState()).toMatchObject({
                draft: { text: MINE },
                error: null,
                isLocked: true,
                status: SessionStatus.Ready,
            });
        });
    });

    describe('when the login ended', () => {
        it.each([
            ['the check', (session: EditorSession) => session.check(MINE)],
            [
                'the look at the server',
                (session: EditorSession) => session.refresh(),
            ],
            ['the save', (session: EditorSession) => session.save(MINE)],
        ])(
            'is told by %s and can be saved after a new login',
            async (_, ask) => {
                const session = await openTab();
                session.changed(MINE);
                server.failure = sessionEnded();
                await ask(session);
                expect(session.getState()).toMatchObject({
                    isDirty: true,
                    isSignedOut: true,
                });
                server.failure = null;

                await session.refresh();
                expect(session.getState()).toMatchObject({
                    error: null,
                    isSignedOut: false,
                    save: SaveState.Idle,
                });

                expect(await session.save(MINE)).toBe(SaveAttempt.Saved);
            },
        );
    });
});

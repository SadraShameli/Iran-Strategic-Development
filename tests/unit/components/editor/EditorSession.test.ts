import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type CheckProblem,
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
import { Severity } from '~/lib/book/checks/Check';
import { type BuildInfo, BuildState } from '~/lib/book/snapshot';
import { FailureKind } from '~/lib/request/requestFailure';

const FILE = 'content/book/part-2/vision.md';
const SHA = 'a'.repeat(64);
const NEXT_SHA = 'b'.repeat(64);
const OTHER_SHA = 'c'.repeat(64);
const NOW = new Date('2026-10-10T08:00:00.000Z');

class FakeApi implements EditingApi {
    builds = 0;
    disk: null | StoredFile = { sha256: SHA, text: '# پشت‌بام\n' };
    problems: CheckProblem[] = [];
    readGate: null | Promise<unknown> = null;
    readonly known: (null | StoredFile | undefined)[] = [];
    reads = 0;
    saveGate: null | Promise<unknown> = null;
    readonly saves: { sha256: null | string; text: string }[] = [];

    build(): Promise<BuildInfo> {
        this.builds += 1;
        return Promise.resolve({
            diagnostics: [],
            durationMs: 0,
            finishedAt: NOW.toISOString(),
            state: BuildState.Succeeded,
        });
    }

    check(): Promise<CheckProblem[]> {
        return Promise.resolve(this.problems);
    }

    async read(
        _file: string,
        known?: null | StoredFile,
    ): Promise<null | StoredFile> {
        this.reads += 1;
        this.known.push(known);
        const disk = this.disk;
        await this.readGate;
        return disk;
    }

    async save(
        _file: string,
        text: string,
        sha256: null | string,
    ): Promise<SaveOutcome> {
        this.saves.push({ sha256, text });
        await this.saveGate;
        if ((this.disk?.sha256 ?? null) !== sha256) {
            return { current: this.disk, kind: SaveOutcomeKind.Conflict };
        }
        this.disk = { sha256: NEXT_SHA, text };
        return { kind: SaveOutcomeKind.Saved, sha256: NEXT_SHA };
    }
}

class MemoryStorage implements DraftStorage {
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
        this.values.set(key, value);
    }
}

function gate(): {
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

describe('EditorSession', () => {
    let api: FakeApi;
    let drafts: EditorDrafts;
    let session: EditorSession;

    beforeEach(() => {
        api = new FakeApi();
        drafts = new EditorDrafts(new MemoryStorage());
        session = new EditorSession(FILE, api, drafts, () => NOW);
    });

    it('reads the whole text on opening, and after that only a newer one', async () => {
        await session.open();
        const { base } = session.getState();
        await session.refresh();
        await session.reload();
        await session.open();

        expect(base).not.toBeNull();
        expect(api.known).toEqual([undefined, base, base, undefined]);
    });

    it('opens the file and starts clean', async () => {
        expect(await session.open()).toBe('# پشت‌بام\n');
        expect(session.getState()).toMatchObject({
            isDirty: false,
            save: SaveState.Idle,
            status: SessionStatus.Ready,
        });
    });

    it('reports a file that does not exist', async () => {
        api.disk = null;

        expect(await session.open()).toBeNull();
        expect(session.getState().status).toBe(SessionStatus.Missing);
    });

    it('becomes dirty on a change and clean again when the text returns', async () => {
        await session.open();
        const listener = vi.fn();
        session.subscribe(listener);

        session.changed('# پشت‌بام\n\nتازه');
        expect(session.getState().isDirty).toBe(true);
        session.changed('# پشت‌بام\n');

        expect(session.getState().isDirty).toBe(false);
        expect(listener).toHaveBeenCalledTimes(2);
    });

    it('saves against the version it read and leaves the build to the server', async () => {
        await session.open();
        session.changed('متن تازه');

        await session.save('متن تازه');

        expect(api.saves).toEqual([{ sha256: SHA, text: 'متن تازه' }]);
        expect(session.getState()).toMatchObject({
            isDirty: false,
            save: SaveState.Saved,
        });
        expect(api.builds).toBe(0);
        await session.save('متن دوم');
        expect(api.saves[1]?.sha256).toBe(NEXT_SHA);
    });

    it('stays dirty when the text changed while saving', async () => {
        await session.open();
        session.changed('یک');
        const saving = session.save('یک');
        session.changed('یک دو');

        await saving;

        expect(session.getState().isDirty).toBe(true);
    });

    it('keeps a draft of unsaved text and offers it the next time', async () => {
        await session.open();
        session.changed('نیمه‌کاره');
        session.rememberDraft();

        const reopened = new EditorSession(FILE, api, drafts, () => NOW);
        expect(await reopened.open()).toBe('# پشت‌بام\n');
        expect(reopened.getState().draft).toEqual({
            baseSha: SHA,
            savedAt: NOW.toISOString(),
            text: 'نیمه‌کاره',
        });
        expect(reopened.restoreDraft()).toBe('نیمه‌کاره');
        expect(reopened.getState()).toMatchObject({
            draft: null,
            isDirty: true,
        });
    });

    it('locks an undecided draft against reloads, polls and saves', async () => {
        await session.open();
        session.changed('نیمه‌کاره');
        session.rememberDraft();
        const reopened = new EditorSession(FILE, api, drafts, () => NOW);
        await reopened.open();
        api.disk = { sha256: OTHER_SHA, text: 'ویرایش Claude' };

        reopened.rememberDraft();
        expect(await reopened.refresh()).toBeNull();
        await reopened.save('متن دیگر');

        expect(reopened.getState()).toMatchObject({ isLocked: true });
        expect(api.saves).toEqual([]);
        expect(drafts.read(FILE)?.text).toBe('نیمه‌کاره');
    });

    it('keeps saving drafts of a restored draft until it is saved', async () => {
        await session.open();
        session.changed('نیمه‌کاره');
        session.rememberDraft();
        const reopened = new EditorSession(FILE, api, drafts, () => NOW);
        await reopened.open();

        expect(reopened.restoreDraft()).toBe('نیمه‌کاره');
        expect(reopened.getState().isLocked).toBe(false);
        reopened.changed('نیمه‌کاره و بیشتر');
        reopened.rememberDraft();

        expect(drafts.read(FILE)?.text).toBe('نیمه‌کاره و بیشتر');
    });

    it('marks a draft taken before the file changed on disk, and saves it against its own version', async () => {
        await session.open();
        session.changed('نسخه کهنه من');
        session.rememberDraft();
        api.disk = { sha256: OTHER_SHA, text: 'ویرایش تازه Claude' };
        const reopened = new EditorSession(FILE, api, drafts, () => NOW);
        await reopened.open();

        expect(reopened.getState().isDraftStale).toBe(true);
        reopened.changed(reopened.restoreDraft() ?? '');
        await reopened.save('نسخه کهنه من');

        expect(api.saves).toEqual([{ sha256: SHA, text: 'نسخه کهنه من' }]);
        expect(reopened.getState().conflict).toEqual({
            current: { sha256: OTHER_SHA, text: 'ویرایش تازه Claude' },
        });
    });

    it('refuses to save while a draft is undecided and says why', async () => {
        await session.open();
        session.changed('نیمه‌کاره');
        session.rememberDraft();
        const reopened = new EditorSession(FILE, api, drafts, () => NOW);
        await reopened.open();

        expect(await reopened.save('متن')).toBe(SaveAttempt.Locked);
        expect(api.saves).toEqual([]);
    });

    it('reports how a save went', async () => {
        await session.open();
        session.changed('متن');

        expect(await session.save('متن')).toBe(SaveAttempt.Saved);
        api.disk = { sha256: OTHER_SHA, text: 'دیگر' };
        session.changed('متن تازه');
        expect(await session.save('متن تازه')).toBe(SaveAttempt.Conflict);
    });

    it('marks an undecided draft stale when the file is reloaded under it', async () => {
        await session.open();
        session.changed('نیمه‌کاره');
        session.rememberDraft();
        const reopened = new EditorSession(FILE, api, drafts, () => NOW);
        await reopened.open();
        expect(reopened.getState().isDraftStale).toBe(false);
        api.disk = { sha256: OTHER_SHA, text: 'نسخه بازگردانده' };

        await reopened.reload();

        expect(reopened.getState()).toMatchObject({
            isDraftStale: true,
            isLocked: true,
        });
    });

    it('rebases the kept draft on a save that finished while typing went on', async () => {
        await session.open();
        const saving = gate();
        api.saveGate = saving.promise;
        session.changed('یک');
        const save = session.save('یک');
        session.changed('یک دو');
        session.rememberDraft();
        saving.open();
        await save;

        expect(drafts.read(FILE)).toMatchObject({
            baseSha: NEXT_SHA,
            text: 'یک دو',
        });
    });

    it('does not replace text typed while the disk check was in flight', async () => {
        await session.open();
        const check = gate();
        api.readGate = check.promise;
        api.disk = { sha256: OTHER_SHA, text: 'ویرایش Claude' };

        const refreshing = session.refresh();
        session.changed('تایپ تازه');
        check.open();

        expect(await refreshing).toBeNull();
        expect(session.getState().conflict).toEqual({
            current: { sha256: OTHER_SHA, text: 'ویرایش Claude' },
        });
    });

    it('does not check the disk while a save is in flight', async () => {
        await session.open();
        const saving = gate();
        api.saveGate = saving.promise;
        session.changed('متن');
        const save = session.save('متن');
        const readsBefore = api.reads;

        expect(await session.refresh()).toBeNull();
        expect(api.reads).toBe(readsBefore);
        saving.open();
        await save;
    });

    it('ignores a disk check that raced its own save', async () => {
        await session.open();
        const check = gate();
        api.readGate = check.promise;
        const refreshing = session.refresh();
        api.readGate = null;
        session.changed('متن');
        await session.save('متن');
        check.open();

        expect(await refreshing).toBeNull();
        expect(session.getState()).toMatchObject({
            conflict: null,
            isDirty: false,
        });
    });

    it('forgets a draft once it is saved or discarded', async () => {
        await session.open();
        session.changed('نیمه‌کاره');
        session.rememberDraft();
        await session.save('نیمه‌کاره');

        expect(drafts.read(FILE)).toBeNull();
        session.changed('دوباره');
        session.rememberDraft();
        const reopened = new EditorSession(FILE, api, drafts, () => NOW);
        await reopened.open();
        reopened.discardDraft();
        expect(drafts.read(FILE)).toBeNull();
        expect(reopened.getState().draft).toBeNull();
    });

    it('reports a conflict when the file changed on disk, and keeps my text on request', async () => {
        await session.open();
        api.disk = { sha256: OTHER_SHA, text: 'نسخه دیگر' };
        session.changed('نسخه من');

        await session.save('نسخه من');
        expect(session.getState().conflict).toEqual({
            current: { sha256: OTHER_SHA, text: 'نسخه دیگر' },
        });

        await session.keepMine('نسخه من');
        expect(api.saves.at(-1)).toEqual({
            sha256: OTHER_SHA,
            text: 'نسخه من',
        });
        expect(session.getState()).toMatchObject({
            conflict: null,
            isDirty: false,
            save: SaveState.Saved,
        });
    });

    it('takes the version on disk instead', async () => {
        await session.open();
        api.disk = { sha256: OTHER_SHA, text: 'نسخه دیگر' };
        session.changed('نسخه من');
        await session.save('نسخه من');

        expect(session.takeTheirs()).toBe('نسخه دیگر');
        expect(session.getState()).toMatchObject({
            conflict: null,
            isDirty: false,
        });
        await session.save('ادامه');
        expect(api.saves.at(-1)?.sha256).toBe(OTHER_SHA);
    });

    it('reloads a file changed on disk when nothing is unsaved', async () => {
        await session.open();
        api.disk = { sha256: OTHER_SHA, text: 'ویرایش Claude' };

        expect(await session.refresh()).toBe('ویرایش Claude');
        expect(session.getState().conflict).toBeNull();
        expect(await session.refresh()).toBeNull();
    });

    it('asks before replacing unsaved text with a file changed on disk', async () => {
        await session.open();
        session.changed('نسخه من');
        api.disk = { sha256: OTHER_SHA, text: 'ویرایش Claude' };

        expect(await session.refresh()).toBeNull();
        expect(session.getState().conflict).toEqual({
            current: { sha256: OTHER_SHA, text: 'ویرایش Claude' },
        });
    });

    it('reloads the file after a restore, even when its sha changed', async () => {
        await session.open();
        api.disk = { sha256: OTHER_SHA, text: 'نسخه بازگردانده' };

        expect(await session.reload()).toBe('نسخه بازگردانده');
        expect(session.getState()).toMatchObject({
            base: { sha256: OTHER_SHA, text: 'نسخه بازگردانده' },
            isDirty: false,
            status: SessionStatus.Ready,
        });
    });

    it('forgets that the text was removed once the same text is back', async () => {
        await session.open();
        const removed = api.disk;
        api.disk = null;
        await session.refresh();
        expect(session.getState().conflict).toEqual({ current: null });

        api.disk = removed;
        expect(await session.reload()).toBeNull();

        expect(session.getState()).toMatchObject({
            conflict: null,
            isDirty: false,
        });
        session.changed('ادامه');
        expect(await session.save('ادامه')).toBe(SaveAttempt.Saved);
    });

    it('checks the text and keeps the findings', async () => {
        await session.open();
        const problem = {
            code: 'arabic-letters',
            file: FILE,
            line: 1,
            message: 'uses Arabic ي or ك',
            severity: Severity.Warning,
        };
        api.problems = [problem];

        await session.check('# پشت‌بام ي');

        expect(session.getState().problems).toEqual([problem]);
    });

    it('reports a failed save without losing the text', async () => {
        await session.open();
        session.changed('متن');
        api.save = () => Promise.reject(new Error('disk full'));

        await session.save('متن');

        expect(session.getState()).toMatchObject({
            error: { detail: 'disk full', kind: FailureKind.Broken },
            isDirty: true,
            save: SaveState.Failed,
        });
    });
});

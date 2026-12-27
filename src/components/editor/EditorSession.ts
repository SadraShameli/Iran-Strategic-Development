import {
    type BookApi,
    type CheckProblem,
    type SaveOutcome,
    SaveOutcomeKind,
    type StoredFile,
} from '~/components/editor/BookApi';
import type {
    EditorDraft,
    EditorDrafts,
    KeptDraft,
} from '~/components/editor/EditorDrafts';
import {
    FailureKind,
    failureOf,
    type RequestFailure,
} from '~/lib/request/requestFailure';

export enum SaveAttempt {
    Conflict = 'conflict',
    Failed = 'failed',
    Locked = 'locked',
    Saved = 'saved',
}

export enum SaveState {
    Failed = 'failed',
    Idle = 'idle',
    Saved = 'saved',
    Saving = 'saving',
}

export enum SessionStatus {
    Failed = 'failed',
    Loading = 'loading',
    Missing = 'missing',
    Ready = 'ready',
}

export interface Conflict {
    readonly current: null | StoredFile;
}

export type EditingApi = Pick<BookApi, 'build' | 'check' | 'read' | 'save'>;

export interface SessionState {
    readonly base: null | StoredFile;
    readonly conflict: Conflict | null;
    readonly draft: EditorDraft | null;
    readonly error: null | RequestFailure;
    readonly isChecked: boolean;
    readonly isDirty: boolean;
    readonly isDraftMine: boolean;
    readonly isDraftStale: boolean;
    readonly isKept: boolean;
    readonly isKeptForOther: boolean;
    readonly isLocked: boolean;
    readonly isSignedOut: boolean;
    readonly otherDrafts: number;
    readonly problems: readonly CheckProblem[];
    readonly save: SaveState;
    readonly status: SessionStatus;
}

type DraftOffer = Pick<
    SessionState,
    'draft' | 'isDraftMine' | 'isDraftStale' | 'isLocked' | 'otherDrafts'
>;

type DraftStore = Pick<
    EditorDrafts,
    'clear' | 'forget' | 'has' | 'hasForOther' | 'list' | 'read' | 'write'
>;

const NO_OFFER: DraftOffer = {
    draft: null,
    isDraftMine: true,
    isDraftStale: false,
    isLocked: false,
    otherDrafts: 0,
};

const INITIAL_STATE: SessionState = {
    ...NO_OFFER,
    base: null,
    conflict: null,
    error: null,
    isChecked: false,
    isDirty: false,
    isKept: true,
    isKeptForOther: false,
    isSignedOut: false,
    problems: [],
    save: SaveState.Idle,
    status: SessionStatus.Loading,
};

export class EditorSession {
    readonly #api: EditingApi;
    readonly #drafts: DraftStore;
    readonly #file: string;
    #isAbandoned = false;
    #latest = '';
    readonly #left = new Set<string>();
    readonly #listeners = new Set<() => void>();
    readonly #now: () => Date;
    #offered: KeptDraft | null = null;
    #origin: null | string = null;
    #queued: null | string = null;
    #refusals = 0;
    #restored: KeptDraft | null = null;
    #running: null | Promise<SaveAttempt> = null;
    #state: SessionState = INITIAL_STATE;
    #typedAt = '';
    readonly #unanswered = new Set<string>();
    readonly #writer = newWriter();

    getState = (): SessionState => this.#state;

    subscribe = (listener: () => void): (() => void) => {
        this.#listeners.add(listener);
        return () => {
            this.#listeners.delete(listener);
        };
    };

    constructor(
        file: string,
        api: EditingApi,
        drafts: DraftStore,
        now: () => Date = () => new Date(),
    ) {
        this.#file = file;
        this.#api = api;
        this.#drafts = drafts;
        this.#now = now;
    }

    #adopt(file: StoredFile): string {
        this.#latest = file.text;
        this.#origin = file.sha256;
        this.#unanswered.clear();
        const { draft } = this.#state;
        this.#update({
            base: file,
            conflict: null,
            isDirty: false,
            isDraftStale: draft !== null && draft.baseSha !== file.sha256,
            status: SessionStatus.Ready,
        });
        this.rememberDraft();
        return file.text;
    }

    #answered(refusalsWhenAsked: number): void {
        if (refusalsWhenAsked !== this.#refusals) return;
        const { error, isSignedOut, save } = this.#state;
        const isRefused =
            save === SaveState.Failed &&
            (error?.kind === FailureKind.SignedOut ||
                error?.kind === FailureKind.OtherMember);
        if (!isSignedOut && !isRefused) return;
        this.#update({
            isSignedOut: false,
            ...(isRefused && { error: null, save: SaveState.Idle }),
        });
    }

    #confirm(file: StoredFile): void {
        this.#origin = file.sha256;
        this.#unanswered.clear();
        this.#update({
            base: file,
            conflict: null,
            error: null,
            isDirty: this.#latest !== file.text,
            save: SaveState.Saved,
        });
        this.rememberDraft();
    }

    #failed(error: unknown): RequestFailure {
        const failure = failureOf(error);
        if (
            failure.kind === FailureKind.SignedOut ||
            failure.kind === FailureKind.OtherMember
        ) {
            this.#refusals += 1;
        }
        if (failure.kind === FailureKind.SignedOut) {
            this.#update({ isSignedOut: true });
        }
        return failure;
    }

    #offer(base: null | StoredFile): DraftOffer {
        const kept = this.#drafts
            .list(this.#file)
            .filter(({ writer }) => !this.#left.has(writer));
        const [newest] = kept;
        this.#offered = newest ?? null;
        if (newest === undefined) return NO_OFFER;
        return {
            draft: newest.draft,
            isDraftMine: newest.isMine,
            isDraftStale: base !== null && newest.draft.baseSha !== base.sha256,
            isLocked: true,
            otherDrafts: kept.length - 1,
        };
    }

    async #readAgain(): Promise<null | StoredFile | undefined> {
        const refusals = this.#refusals;
        try {
            const file = await this.#api.read(this.#file, this.#state.base);
            this.#answered(refusals);
            return file;
        } catch (error) {
            this.#failed(error);
            return undefined;
        }
    }

    #reconcile(file: null | StoredFile): null | string {
        const { base, conflict, isDirty } = this.#state;
        if (file !== null && file.sha256 === base?.sha256) {
            if (conflict !== null) this.#update({ conflict: null });
            return null;
        }
        if (file !== null && !isDirty) return this.#adopt(file);
        if (
            file !== null &&
            (file.text === this.#latest || this.#unanswered.has(file.text))
        ) {
            this.#confirm(file);
            return null;
        }
        this.#update({
            conflict: { current: file },
            error: null,
            save: SaveState.Idle,
        });
        return null;
    }

    #start(text: string, sha256: null | string): Promise<SaveAttempt> {
        const run = async () => {
            try {
                return await this.#writeUntilCurrent(text, sha256);
            } finally {
                this.#queued = null;
                this.#running = null;
            }
        };
        this.#running ??= run();
        return this.#running;
    }

    #update(change: Partial<SessionState>): void {
        this.#state = { ...this.#state, ...change };
        for (const listener of this.#listeners) listener();
    }

    async #write(text: string, sha256: null | string): Promise<SaveAttempt> {
        this.#update({ error: null, save: SaveState.Saving });
        const refusals = this.#refusals;
        let outcome: SaveOutcome;
        try {
            outcome = await this.#api.save(this.#file, text, sha256);
        } catch (error) {
            this.#unanswered.add(text);
            this.#update({
                error: this.#failed(error),
                save: SaveState.Failed,
            });
            return SaveAttempt.Failed;
        }
        this.#answered(refusals);
        if (outcome.kind === SaveOutcomeKind.Saved) {
            this.#confirm({ sha256: outcome.sha256, text });
            return SaveAttempt.Saved;
        }
        const { current } = outcome;
        if (current?.text === text) {
            this.#confirm(current);
            return SaveAttempt.Saved;
        }
        if (current !== null && this.#unanswered.has(current.text)) {
            this.#confirm(current);
            return this.#write(text, current.sha256);
        }
        this.#update({ conflict: { current }, save: SaveState.Idle });
        return SaveAttempt.Conflict;
    }

    async #writeUntilCurrent(
        text: string,
        sha256: null | string,
    ): Promise<SaveAttempt> {
        const attempt = await this.#write(text, sha256);
        const next = this.#queued;
        this.#queued = null;
        return next !== null &&
            attempt === SaveAttempt.Saved &&
            next !== this.#state.base?.text
            ? this.#writeUntilCurrent(next, this.#origin)
            : attempt;
    }

    abandonDraft(): void {
        this.#isAbandoned = true;
        this.#drafts.clear(this.#file, this.#writer);
    }

    changed(text: string): void {
        this.#isAbandoned = false;
        if (text !== this.#latest) {
            this.#latest = text;
            this.#typedAt = this.#now().toISOString();
        }
        const isDirty = text !== this.#state.base?.text;
        if (isDirty !== this.#state.isDirty) {
            this.#update({
                isDirty,
                ...(this.#state.save === SaveState.Saved && {
                    save: SaveState.Idle,
                }),
            });
        }
        this.rememberDraft();
    }

    async check(text: string, signal?: AbortSignal): Promise<void> {
        const refusals = this.#refusals;
        try {
            const problems = await this.#api.check(this.#file, text, signal);
            this.#answered(refusals);
            if (!signal?.aborted) this.#update({ isChecked: true, problems });
        } catch (error) {
            this.#failed(error);
        }
    }

    discardDraft(): void {
        if (this.#offered === null) return;
        this.#drafts.forget(this.#file, this.#offered);
        this.#update(this.#offer(this.#state.base));
    }

    draftsChanged(): void {
        const isKeptForOther = this.#drafts.hasForOther(this.#file);
        if (isKeptForOther !== this.#state.isKeptForOther) {
            this.#update({ isKeptForOther });
        }
        if (this.#offered !== null) {
            this.#update(this.#offer(this.#state.base));
        } else if (!this.#drafts.has(this.#file, this.#writer)) {
            this.rememberDraft();
        }
    }

    keepMine(text: string): Promise<SaveAttempt> {
        const { conflict } = this.#state;
        return conflict === null
            ? this.save(text)
            : this.#start(text, conflict.current?.sha256 ?? null);
    }

    leaveDraft(): void {
        if (this.#offered === null) return;
        this.#left.add(this.#offered.writer);
        this.#update(this.#offer(this.#state.base));
    }

    async open(): Promise<null | string> {
        this.#update({ error: null, status: SessionStatus.Loading });
        const refusals = this.#refusals;
        try {
            const file = await this.#api.read(this.#file);
            this.#answered(refusals);
            for (const kept of this.#drafts.list(this.#file)) {
                if (kept.draft.text === file?.text) {
                    this.#drafts.forget(this.#file, kept);
                }
            }
            this.#latest = file?.text ?? '';
            this.#origin = file?.sha256 ?? null;
            this.#update({
                ...this.#offer(file),
                base: file,
                isDirty: false,
                isKeptForOther: this.#drafts.hasForOther(this.#file),
                status:
                    file === null ? SessionStatus.Missing : SessionStatus.Ready,
            });
            return file?.text ?? null;
        } catch (error) {
            this.#update({
                draft: this.#drafts.read(this.#file),
                error: this.#failed(error),
                status: SessionStatus.Failed,
            });
            return null;
        }
    }

    async refresh(): Promise<null | string> {
        const { base } = this.#state;
        if (base === null || !isQuiet(this.#state)) return null;
        const file = await this.#readAgain();
        const isStillQuiet = this.#state.base === base && isQuiet(this.#state);
        return file === undefined || !isStillQuiet
            ? null
            : this.#reconcile(file);
    }

    async reload(): Promise<null | string> {
        const { base } = this.#state;
        const file = await this.#readAgain();
        const isStillCurrent =
            this.#state.base === base && this.#state.save !== SaveState.Saving;
        return file === undefined || !isStillCurrent
            ? null
            : this.#reconcile(file);
    }

    rememberDraft(): void {
        if (
            this.#isAbandoned ||
            this.#state.isLocked ||
            this.#state.status !== SessionStatus.Ready
        ) {
            return;
        }
        let isKept = true;
        if (this.#state.isDirty) {
            isKept = this.#drafts.write(
                this.#file,
                {
                    baseSha: this.#origin,
                    savedAt: this.#typedAt,
                    text: this.#latest,
                },
                this.#writer,
            );
        } else {
            this.#drafts.clear(this.#file, this.#writer);
        }
        if (isKept && this.#restored !== null) {
            this.#drafts.forget(this.#file, this.#restored);
            this.#restored = null;
        }
        if (isKept !== this.#state.isKept) this.#update({ isKept });
    }

    restoreDraft(): null | string {
        const offered = this.#offered;
        if (offered === null) return null;
        const { draft, writer } = offered;
        const { base } = this.#state;
        this.#offered = null;
        this.#restored = writer === this.#writer ? null : offered;
        this.#latest = draft.text;
        this.#typedAt = draft.savedAt;
        this.#origin = base === null ? null : draft.baseSha;
        this.#update({
            ...NO_OFFER,
            isDirty: draft.text !== base?.text,
            save: SaveState.Idle,
            status: SessionStatus.Ready,
        });
        this.rememberDraft();
        return draft.text;
    }

    save(text: string): Promise<SaveAttempt> {
        const { base, conflict, isLocked } = this.#state;
        if (isLocked) return Promise.resolve(SaveAttempt.Locked);
        if (this.#running !== null) {
            this.#queued = text;
            return this.#running;
        }
        if (conflict !== null) return Promise.resolve(SaveAttempt.Conflict);
        if (text === base?.text && this.#origin === base.sha256) {
            this.#update({ error: null, save: SaveState.Saved });
            return Promise.resolve(SaveAttempt.Saved);
        }
        return this.#start(text, this.#origin);
    }

    takeTheirs(): null | string {
        const { conflict } = this.#state;
        if (conflict === null) return null;
        if (conflict.current !== null) return this.#adopt(conflict.current);
        this.rememberDraft();
        this.#update({
            ...this.#offer(null),
            base: null,
            conflict: null,
            isDirty: false,
            status: SessionStatus.Missing,
        });
        return null;
    }
}

function isQuiet(state: SessionState): boolean {
    return (
        state.conflict === null &&
        !state.isLocked &&
        state.save !== SaveState.Saving &&
        state.status === SessionStatus.Ready
    );
}

function newWriter(): string {
    return [...crypto.getRandomValues(new Uint32Array(2))]
        .map((part) => part.toString(36))
        .join('');
}

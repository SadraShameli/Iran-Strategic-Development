export type DraftStorage = Pick<
    Storage,
    'getItem' | 'key' | 'length' | 'removeItem' | 'setItem'
>;

export interface EditorDraft {
    readonly baseSha: null | string;
    readonly savedAt: string;
    readonly text: string;
}

export interface KeptDraft {
    readonly draft: EditorDraft;
    readonly writer: string;
}

const PREFIX = 'editor-draft:';
const WRITER_MARK = '#';
const UNNAMED_WRITER = '';

export class EditorDrafts {
    static browser(): EditorDrafts {
        try {
            return new EditorDrafts(
                typeof window === 'undefined' ? null : localStorage,
            );
        } catch {
            return new EditorDrafts(null);
        }
    }

    readonly #storage: DraftStorage | null;
    readonly #unstored = new Map<string, EditorDraft>();

    constructor(storage: DraftStorage | null) {
        this.#storage = storage;
    }

    #at(key: string): EditorDraft | null {
        const unstored = this.#unstored.get(key);
        if (unstored !== undefined) return unstored;
        try {
            const stored = this.#storage?.getItem(key) ?? null;
            if (stored === null) return null;
            const parsed: unknown = JSON.parse(stored);
            return isDraft(parsed) ? parsed : null;
        } catch {
            return null;
        }
    }

    #keys(): Set<string> {
        const keys = new Set(this.#unstored.keys());
        try {
            const { length } = this.#storage ?? { length: 0 };
            for (let index = 0; index < length; index += 1) {
                const key = this.#storage?.key(index) ?? null;
                if (key !== null) keys.add(key);
            }
        } catch {
            return keys;
        }
        return keys;
    }

    get hasUnstored(): boolean {
        return this.#unstored.size > 0;
    }

    clear(file: string, writer = UNNAMED_WRITER): void {
        const key = keyOf(file, writer);
        this.#unstored.delete(key);
        try {
            this.#storage?.removeItem(key);
        } catch {}
    }

    forget(file: string, { draft, writer }: KeptDraft): void {
        const now = this.#at(keyOf(file, writer));
        if (now?.text === draft.text && now.savedAt === draft.savedAt) {
            this.clear(file, writer);
        }
    }

    has(file: string, writer: string): boolean {
        return this.#at(keyOf(file, writer)) !== null;
    }

    list(file: string): KeptDraft[] {
        const kept: KeptDraft[] = [];
        for (const key of this.#keys()) {
            const writer = writerOf(key, file);
            const draft = writer === null ? null : this.#at(key);
            if (writer !== null && draft !== null) kept.push({ draft, writer });
        }
        return kept.toSorted((a, b) =>
            b.draft.savedAt.localeCompare(a.draft.savedAt),
        );
    }

    read(file: string): EditorDraft | null {
        return this.list(file)[0]?.draft ?? null;
    }

    write(file: string, draft: EditorDraft, writer = UNNAMED_WRITER): boolean {
        const key = keyOf(file, writer);
        try {
            if (this.#storage !== null) {
                this.#storage.setItem(key, JSON.stringify(draft));
                this.#unstored.delete(key);
                return true;
            }
        } catch {}
        this.#unstored.set(key, draft);
        return false;
    }
}

function isDraft(value: unknown): value is EditorDraft {
    if (typeof value !== 'object' || value === null) return false;
    const { baseSha, savedAt, text } = value as Partial<
        Record<keyof EditorDraft, unknown>
    >;
    return (
        typeof text === 'string' &&
        typeof savedAt === 'string' &&
        (baseSha === null || typeof baseSha === 'string')
    );
}

function keyOf(file: string, writer: string): string {
    const key = PREFIX + file;
    return writer === UNNAMED_WRITER ? key : `${key}${WRITER_MARK}${writer}`;
}

function writerOf(key: string, file: string): null | string {
    const unnamed = keyOf(file, UNNAMED_WRITER);
    if (key === unnamed) return UNNAMED_WRITER;
    const named = `${unnamed}${WRITER_MARK}`;
    return key.startsWith(named) ? key.slice(named.length) : null;
}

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
    readonly isMine: boolean;
    readonly writer: string;
}

interface StoredDraft {
    readonly draft: EditorDraft;
    readonly member: null | string;
}

const PREFIX = 'editor-draft:';
const WRITER_MARK = '#';
const UNNAMED_WRITER = '';

export class EditorDrafts {
    static browser(member: null | string): EditorDrafts {
        try {
            return new EditorDrafts(
                typeof window === 'undefined' ? null : localStorage,
                member,
            );
        } catch {
            return new EditorDrafts(null, member);
        }
    }

    readonly #member: null | string;
    readonly #storage: DraftStorage | null;
    readonly #unstored = new Map<string, StoredDraft>();

    constructor(storage: DraftStorage | null, member: null | string = null) {
        this.#member = member;
        this.#storage = storage;
    }

    #at(key: string): null | StoredDraft {
        const unstored = this.#unstored.get(key);
        if (unstored !== undefined) return unstored;
        try {
            const stored = this.#storage?.getItem(key) ?? null;
            if (stored === null) return null;
            return storedDraft(JSON.parse(stored));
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

    #storedFor(file: string): (StoredDraft & { readonly writer: string })[] {
        return [...this.#keys()].flatMap((key) => {
            const writer = writerOf(key, file);
            const stored = writer === null ? null : this.#at(key);
            return writer === null || stored === null
                ? []
                : [{ ...stored, writer }];
        });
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
        const now = this.#at(keyOf(file, writer))?.draft;
        if (now?.text === draft.text && now.savedAt === draft.savedAt) {
            this.clear(file, writer);
        }
    }

    has(file: string, writer: string): boolean {
        return this.#at(keyOf(file, writer)) !== null;
    }

    hasForOther(file: string): boolean {
        return this.#storedFor(file).some(
            ({ member }) => member !== null && member !== this.#member,
        );
    }

    list(file: string): KeptDraft[] {
        return this.#storedFor(file)
            .filter(({ member }) => member === null || member === this.#member)
            .map(({ draft, member, writer }) => ({
                draft,
                isMine: member === this.#member,
                writer,
            }))
            .toSorted((a, b) => b.draft.savedAt.localeCompare(a.draft.savedAt));
    }

    read(file: string): EditorDraft | null {
        return this.list(file).find(({ isMine }) => isMine)?.draft ?? null;
    }

    write(file: string, draft: EditorDraft, writer = UNNAMED_WRITER): boolean {
        const key = keyOf(file, writer);
        const member = this.#member;
        try {
            if (this.#storage !== null) {
                this.#storage.setItem(
                    key,
                    JSON.stringify({
                        ...draft,
                        ...(member !== null && { member }),
                    }),
                );
                this.#unstored.delete(key);
                return true;
            }
        } catch {}
        this.#unstored.set(key, { draft, member });
        return false;
    }
}

function keyOf(file: string, writer: string): string {
    const key = PREFIX + file;
    return writer === UNNAMED_WRITER ? key : `${key}${WRITER_MARK}${writer}`;
}

function storedDraft(value: unknown): null | StoredDraft {
    if (typeof value !== 'object' || value === null) return null;
    const { baseSha, member, savedAt, text } = value as Partial<
        Record<'member' | keyof EditorDraft, unknown>
    >;
    const isDraft =
        typeof text === 'string' &&
        typeof savedAt === 'string' &&
        (baseSha === null || typeof baseSha === 'string');
    return isDraft
        ? {
              draft: { baseSha, savedAt, text },
              member: typeof member === 'string' ? member : null,
          }
        : null;
}

function writerOf(key: string, file: string): null | string {
    const unnamed = keyOf(file, UNNAMED_WRITER);
    if (key === unnamed) return UNNAMED_WRITER;
    const named = `${unnamed}${WRITER_MARK}`;
    return key.startsWith(named) ? key.slice(named.length) : null;
}

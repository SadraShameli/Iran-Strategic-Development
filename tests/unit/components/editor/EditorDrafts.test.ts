import { describe, expect, it } from 'vitest';

import {
    type DraftStorage,
    EditorDrafts,
} from '~/components/editor/EditorDrafts';

class BrokenStorage implements DraftStorage {
    get length(): number {
        throw new Error('storage is disabled');
    }

    getItem(): null | string {
        throw new Error('storage is disabled');
    }

    key(): null | string {
        throw new Error('storage is disabled');
    }

    removeItem(): void {
        throw new Error('storage is disabled');
    }

    setItem(): void {
        throw new Error('quota exceeded');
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

const FILE = 'content/book/part-2/vision.md';
const DRAFT = {
    baseSha: 'a'.repeat(64),
    savedAt: '2026-10-10T08:00:00.000Z',
    text: '# پشت‌بام\n\nمتن تازه',
};

describe('EditorDrafts', () => {
    it('keeps a draft per file until it is cleared', () => {
        const drafts = new EditorDrafts(new MemoryStorage());

        drafts.write(FILE, DRAFT);

        expect(drafts.read(FILE)).toEqual(DRAFT);
        expect(drafts.read('content/book/other.md')).toBeNull();
        drafts.clear(FILE);
        expect(drafts.read(FILE)).toBeNull();
    });

    it('remembers a draft of a file that did not exist yet', () => {
        const drafts = new EditorDrafts(new MemoryStorage());

        drafts.write(FILE, { ...DRAFT, baseSha: null });

        expect(drafts.read(FILE)?.baseSha).toBeNull();
    });

    it('ignores drafts it cannot read', () => {
        const storage = new MemoryStorage();
        const drafts = new EditorDrafts(storage);
        storage.setItem(`editor-draft:${FILE}`, '{"text": 7}');
        storage.setItem('editor-draft:content/book/b.md', 'not json');

        expect(drafts.read(FILE)).toBeNull();
        expect(drafts.read('content/book/b.md')).toBeNull();
    });

    it('shows a draft to its own member only, and says that another has one', () => {
        const storage = new MemoryStorage();
        const mina = new EditorDrafts(storage, 'mina');
        const omid = new EditorDrafts(storage, 'omid');

        mina.write(FILE, DRAFT, 'tab');

        expect(omid.list(FILE)).toEqual([]);
        expect(omid.read(FILE)).toBeNull();
        expect(omid.hasForOther(FILE)).toBe(true);
        expect(omid.hasForOther('content/book/other.md')).toBe(false);
        expect(mina.list(FILE)).toEqual([
            { draft: DRAFT, isMine: true, writer: 'tab' },
        ]);
        expect(mina.hasForOther(FILE)).toBe(false);
    });

    it('shows a draft without a name to every member as nobody’s own', () => {
        const storage = new MemoryStorage();
        storage.setItem(`editor-draft:${FILE}#tab`, JSON.stringify(DRAFT));

        for (const member of ['mina', 'omid']) {
            const drafts = new EditorDrafts(storage, member);
            expect(drafts.list(FILE)).toEqual([
                { draft: DRAFT, isMine: false, writer: 'tab' },
            ]);
            expect(drafts.read(FILE)).toBeNull();
            expect(drafts.hasForOther(FILE)).toBe(false);
        }
        expect(new EditorDrafts(storage).read(FILE)).toEqual(DRAFT);
    });

    it('works without storage, or when the browser refuses it', () => {
        for (const drafts of [
            new EditorDrafts(null),
            new EditorDrafts(new BrokenStorage()),
        ]) {
            drafts.write(FILE, DRAFT);
            drafts.clear(FILE);
            expect(drafts.read(FILE)).toBeNull();
        }
    });
});

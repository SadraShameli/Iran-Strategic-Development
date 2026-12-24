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

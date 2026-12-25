import { describe, expect, it, vi } from 'vitest';

import {
    type KeyValueStore,
    ReaderMemory,
} from '~/components/book/ReaderMemory';
import { ViewMode, ZoomPreset } from '~/components/book/viewer/types';

class BrokenStore implements KeyValueStore {
    getItem(): null | string {
        throw new Error('storage is disabled');
    }

    setItem(): void {
        throw new Error('quota exceeded');
    }
}

class MemoryStore implements KeyValueStore {
    readonly values = new Map<string, string>();

    getItem(key: string): null | string {
        return this.values.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        this.values.set(key, value);
    }
}

describe('ReaderMemory', () => {
    it('starts with the defaults on a fresh browser', () => {
        const memory = new ReaderMemory(new MemoryStore());

        expect(memory.lastPage()).toBeNull();
        expect(memory.mode()).toBe(ViewMode.Continuous);
        expect(memory.zoom()).toBe(ZoomPreset.Auto);
        expect(memory.hasThumbnails()).toBe(false);
        expect(memory.isDimmed()).toBe(false);
    });

    it('remembers the reading position, zoom, view mode and thumbnails', () => {
        const store = new MemoryStore();
        const memory = new ReaderMemory(store);

        memory.rememberPage(37);
        memory.rememberZoom(1.5);
        memory.rememberMode(ViewMode.Spread);
        memory.rememberThumbnails(true);
        memory.rememberDimmed(true);
        const again = new ReaderMemory(store);

        expect(again.lastPage()).toBe(37);
        expect(again.zoom()).toBe(1.5);
        expect(again.mode()).toBe(ViewMode.Spread);
        expect(again.hasThumbnails()).toBe(true);
        expect(again.isDimmed()).toBe(true);
    });

    it('ignores values another version of the app wrote', () => {
        const store = new MemoryStore();
        store.setItem('book-viewer:last-page', 'chapter-7');
        store.setItem('book-viewer:mode', 'scroll-sideways');
        store.setItem('book-viewer:zoom', 'enormous');
        const memory = new ReaderMemory(store);

        expect(memory.lastPage()).toBeNull();
        expect(memory.mode()).toBe(ViewMode.Continuous);
        expect(memory.zoom()).toBe(ZoomPreset.Auto);
    });

    it('keeps working when the browser refuses storage', () => {
        const memory = new ReaderMemory(new BrokenStore());

        expect(() => {
            memory.rememberPage(3);
            memory.rememberZoom(ZoomPreset.PageWidth);
        }).not.toThrow();
        expect(memory.lastPage()).toBeNull();
        expect(memory.zoom()).toBe(ZoomPreset.Auto);
    });

    it('works without any storage at all', () => {
        const memory = new ReaderMemory(null);

        memory.rememberMode(ViewMode.SinglePage);

        expect(memory.mode()).toBe(ViewMode.Continuous);
    });
});

describe('ReaderMemory.browser on the server', () => {
    it('never touches localStorage, which warns on Node', () => {
        let touched = 0;
        vi.stubGlobal('window', undefined);
        Object.defineProperty(globalThis, 'localStorage', {
            configurable: true,
            get() {
                touched += 1;
                return null;
            },
        });

        const memory = ReaderMemory.browser();

        Reflect.deleteProperty(globalThis, 'localStorage');
        vi.unstubAllGlobals();
        expect(touched).toBe(0);
        expect(memory.hasThumbnails()).toBe(false);
    });
});

import { ViewMode, type Zoom } from '~/components/book/viewer/types';
import { isViewMode } from '~/components/book/viewer/viewMode';
import { parseZoom } from '~/components/book/viewer/zoom';

enum MemoryKey {
    Dimmed = 'book-viewer:dimmed',
    LastPage = 'book-viewer:last-page',
    Mode = 'book-viewer:mode',
    Thumbnails = 'book-viewer:thumbnails',
    Zoom = 'book-viewer:zoom',
}

export interface KeyValueStore {
    getItem(key: string): null | string;
    setItem(key: string, value: string): void;
}

const PAGE_NUMBER = /^[1-9]\d{0,5}$/u;

export class ReaderMemory {
    static browser(): ReaderMemory {
        try {
            return new ReaderMemory(
                typeof window === 'undefined' ? null : localStorage,
            );
        } catch {
            return new ReaderMemory(null);
        }
    }

    readonly #store: KeyValueStore | null;

    constructor(store: KeyValueStore | null) {
        this.#store = store;
    }

    #read(key: MemoryKey): null | string {
        try {
            return this.#store?.getItem(key) ?? null;
        } catch {
            return null;
        }
    }

    #write(key: MemoryKey, value: string): void {
        try {
            this.#store?.setItem(key, value);
        } catch {}
    }

    hasThumbnails(): boolean {
        return this.#read(MemoryKey.Thumbnails) === 'true';
    }

    isDimmed(): boolean {
        return this.#read(MemoryKey.Dimmed) === 'true';
    }

    lastPage(): null | number {
        const stored = this.#read(MemoryKey.LastPage);
        return stored !== null && PAGE_NUMBER.test(stored)
            ? Number(stored)
            : null;
    }

    mode(): ViewMode {
        const stored = this.#read(MemoryKey.Mode);
        return stored !== null && isViewMode(stored)
            ? stored
            : ViewMode.Continuous;
    }

    rememberDimmed(isDimmed: boolean): void {
        this.#write(MemoryKey.Dimmed, String(isDimmed));
    }

    rememberMode(mode: ViewMode): void {
        this.#write(MemoryKey.Mode, mode);
    }

    rememberPage(page: number): void {
        this.#write(MemoryKey.LastPage, String(page));
    }

    rememberThumbnails(isOpen: boolean): void {
        this.#write(MemoryKey.Thumbnails, String(isOpen));
    }

    rememberZoom(zoom: Zoom): void {
        this.#write(MemoryKey.Zoom, String(zoom));
    }

    zoom(): Zoom {
        return parseZoom(this.#read(MemoryKey.Zoom));
    }
}

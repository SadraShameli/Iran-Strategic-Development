import {
    type Place,
    rememberedPlace,
    rememberPlace,
} from '~/lib/history/historyEntry';
import { visibleTop } from '~/lib/scroll/keepInView';

export enum KeptPlace {
    BookSearch = 'book-search',
    Documents = 'documents',
    Reader = 'reader',
    ResearchSearch = 'research-search',
}

const SAVE_DELAY_MS = 150;

export function firstInView(
    scroller: HTMLElement,
    items: Iterable<Element>,
): Element | null {
    const top = visibleTop(scroller);
    for (const item of items) {
        if (item.getBoundingClientRect().bottom > top) return item;
    }
    return null;
}

export function keptPlace(name: KeptPlace): null | Place {
    return typeof history === 'undefined' ? null : rememberedPlace(name);
}

export function placeIn(
    scroller: HTMLElement,
    items: Iterable<Element>,
    attribute: string,
): null | Place {
    const top = visibleTop(scroller);
    let count = 0;
    let found: null | Omit<Place, 'count'> = null;
    for (const item of items) {
        count += 1;
        if (found !== null) continue;
        const box = item.getBoundingClientRect();
        if (box.bottom > top) {
            found = {
                key: item.getAttribute(attribute) ?? '',
                offset: box.top - top,
            };
        }
    }
    return found === null ? null : { ...found, count };
}

export function scrollSource(scroller: HTMLElement): Document | HTMLElement {
    return scroller === document.scrollingElement ? document : scroller;
}

export function watchPlace(
    name: KeptPlace,
    scroller: HTMLElement,
    current: () => null | Place,
    onSave?: (place: Place) => void,
): () => void {
    const source = scrollSource(scroller);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = (): void => {
        const place = current();
        if (place === null) return;
        rememberPlace(name, place);
        onSave?.(place);
    };
    const onScroll = (): void => {
        clearTimeout(timer);
        timer = setTimeout(save, SAVE_DELAY_MS);
    };
    source.addEventListener('scroll', onScroll, { passive: true });
    return () => {
        clearTimeout(timer);
        source.removeEventListener('scroll', onScroll);
    };
}

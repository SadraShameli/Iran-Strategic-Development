import { isNumber, isText, orNull, recordOf, shape } from '~/lib/guards';

const STORAGE_KEY = 'kept-page';
const INNER_BLOCKS = ':scope > *, :scope > section > *';
const STILL = 2;

export interface Place {
    readonly block: number;
    readonly passed: number;
}

interface KeptPage {
    readonly pathname: string;
    readonly place: null | Place;
    readonly texts: Readonly<Record<string, string>>;
}

const isKeptPage = shape<KeptPage>({
    pathname: isText,
    place: orNull(shape<Place>({ block: isNumber, passed: isNumber })),
    texts: recordOf(isText),
});

export function keepPage(pathname: string): null | Place {
    const place = currentPlace();
    const texts = Object.fromEntries(
        keptFields().map(({ name, value }) => [name, value]),
    );
    const page: KeptPage = { pathname, place, texts };
    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(page));
    } catch {
        return null;
    }
    return place;
}

export function restorePage(): void {
    const kept = takeStored();
    if (kept?.pathname !== globalThis.location.pathname) return;
    const { place, texts } = kept;
    for (const field of keptFields()) field.value = texts[field.name] ?? '';
    if (place) void returnTo(place);
}

function blocks(): Element[] {
    const main = [...document.querySelectorAll('main')].find(isShown);
    if (!main) return [];
    const siblings = [...(main.parentElement?.children ?? [])];
    return [
        ...main.querySelectorAll(INNER_BLOCKS),
        ...siblings.slice(siblings.indexOf(main) + 1),
    ].filter(isShown);
}

function currentPlace(): null | Place {
    if (document.documentElement.scrollHeight <= innerHeight) return null;
    const boxes = blocks().map((block) => block.getBoundingClientRect());
    const block = boxes.findLastIndex(
        ({ bottom, top }) => top <= 0 && bottom > 0,
    );
    const box = boxes[block];
    return box ? { block, passed: -box.top / box.height } : null;
}

function goTo({ block, passed }: Place): void {
    const box = blocks()[block]?.getBoundingClientRect();
    if (!box) return;
    globalThis.scrollTo({
        behavior: 'instant',
        top: box.top + scrollY + box.height * passed,
    });
}

function keptFields(): (HTMLInputElement | HTMLTextAreaElement)[] {
    return [
        ...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
            ':is(input, textarea)[data-kept]',
        ),
    ].filter(isShown);
}

function isShown(element: Element): boolean {
    return element.getClientRects().length > 0;
}

async function returnTo(place: Place): Promise<void> {
    goTo(place);
    const reached = scrollY;
    await document.fonts.ready;
    if (Math.abs(scrollY - reached) < STILL) goTo(place);
}

function takeStored(): KeptPage | null {
    try {
        const stored = sessionStorage.getItem(STORAGE_KEY);
        sessionStorage.removeItem(STORAGE_KEY);
        const page: unknown = JSON.parse(stored ?? 'null');
        return isKeptPage(page) ? page : null;
    } catch {
        return null;
    }
}

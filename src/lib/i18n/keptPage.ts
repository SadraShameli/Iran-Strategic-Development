const STORAGE_KEY = 'kept-page';
const BLOCKS = 'main > *, main > section > *, main ~ *';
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
    return [...document.querySelectorAll(BLOCKS)];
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

function isKeptPage(value: unknown): value is KeptPage {
    return (
        isRecord(value) &&
        typeof value.pathname === 'string' &&
        (value.place === null || isPlace(value.place)) &&
        isRecord(value.texts) &&
        Object.values(value.texts).every((text) => typeof text === 'string')
    );
}

function isPlace(value: unknown): value is Place {
    return (
        isRecord(value) &&
        typeof value.block === 'number' &&
        typeof value.passed === 'number'
    );
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function keptFields(): (HTMLInputElement | HTMLTextAreaElement)[] {
    return [
        ...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
            ':is(input, textarea)[data-kept]',
        ),
    ];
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

import { z } from 'zod';

const STORAGE_KEY = 'kept-page';
const BLOCKS = 'main > *, main > section > *, main ~ *';
const STILL = 2;

const placeSchema = z.object({ block: z.number(), passed: z.number() });
const pageSchema = z.object({
    pathname: z.string(),
    place: placeSchema.nullable(),
    texts: z.record(z.string(), z.string()),
});

export type Place = Readonly<z.infer<typeof placeSchema>>;
type KeptPage = Readonly<z.infer<typeof pageSchema>>;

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
        const page = pageSchema.safeParse(JSON.parse(stored ?? 'null'));
        return page.data ?? null;
    } catch {
        return null;
    }
}

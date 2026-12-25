import { z } from 'zod';

const targetSchema = z.object({
    page: z.number().int().positive(),
    top: z.number().nonnegative().optional(),
});
const placeSchema = z.object({
    count: z.number(),
    key: z.string(),
    offset: z.number(),
});
const entrySchema = z.object({
    bookTarget: targetSchema.optional().catch(undefined),
    places: z.record(z.string(), placeSchema).optional().catch(undefined),
});

export type HistoryTarget = z.infer<typeof targetSchema>;
export type Place = Readonly<z.infer<typeof placeSchema>>;

type HistoryEntry = z.infer<typeof entrySchema>;

export function historyState(
    target: HistoryTarget | null,
): null | { readonly bookTarget: HistoryTarget } {
    return target ? { bookTarget: target } : null;
}

export function historyTarget(state: unknown): HistoryTarget | null {
    return entryOf(state).bookTarget ?? null;
}

export function rememberedPlace(name: string): null | Place {
    return entryOf(globalThis.history.state).places?.[name] ?? null;
}

export function rememberPlace(name: string, place: Place): void {
    const state: unknown = globalThis.history.state;
    globalThis.history.replaceState(
        {
            ...(typeof state === 'object' && state),
            places: { ...entryOf(state).places, [name]: place },
        },
        '',
    );
}

export function replaceAddress(
    address: string | URL,
    { forget }: { readonly forget?: string } = {},
): void {
    const { bookTarget, places = {} } = entryOf(globalThis.history.state);
    const kept = Object.entries(places).filter(([name]) => name !== forget);
    const entry: HistoryEntry = {
        ...(bookTarget && { bookTarget }),
        ...(kept.length > 0 && { places: Object.fromEntries(kept) }),
    };
    globalThis.history.replaceState(
        Object.keys(entry).length === 0 ? null : entry,
        '',
        address,
    );
}

function entryOf(state: unknown): HistoryEntry {
    const parsed = entrySchema.safeParse(state);
    return parsed.success ? parsed.data : {};
}

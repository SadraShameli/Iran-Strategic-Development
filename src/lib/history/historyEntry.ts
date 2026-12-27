import {
    isNumber,
    isPosition,
    isRecord,
    isText,
    optional,
    recordOf,
    shape,
} from '~/lib/guards';

export interface HistoryTarget {
    readonly page: number;
    readonly top?: number;
}

export interface Place {
    readonly count: number;
    readonly key: string;
    readonly offset: number;
}

interface HistoryEntry {
    readonly bookTarget?: HistoryTarget;
    readonly places?: Readonly<Record<string, Place>>;
}

const isTarget = shape<HistoryTarget>({
    page: isPosition,
    top: optional(isOffset),
});
const isPlaces = recordOf(
    shape<Place>({ count: isNumber, key: isText, offset: isNumber }),
);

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
    if (!isRecord(state)) return {};
    const { bookTarget, places } = state;
    return {
        ...(isTarget(bookTarget) && { bookTarget }),
        ...(isPlaces(places) && { places }),
    };
}

function isOffset(value: unknown): value is number {
    return isNumber(value) && value >= 0;
}

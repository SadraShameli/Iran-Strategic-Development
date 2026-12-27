export type Guard<T> = (value: unknown) => value is T;

export function isCount(value: unknown): value is number {
    return Number.isSafeInteger(value) && Number(value) >= 0;
}

export function isFlag(value: unknown): value is boolean {
    return typeof value === 'boolean';
}

export function isNumber(value: unknown): value is number {
    return Number.isFinite(value);
}

export function isPosition(value: unknown): value is number {
    return isCount(value) && value > 0;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isText(value: unknown): value is string {
    return typeof value === 'string';
}

export function listOf<T>(isItem: Guard<T>): Guard<T[]> {
    return (value): value is T[] =>
        Array.isArray(value) && value.every((item) => isItem(item));
}

export function oneOf<T extends string>(
    options: Readonly<Record<string, T>>,
): Guard<T> {
    const known = new Set<unknown>(Object.values(options));
    return (value): value is T => known.has(value);
}

export function optional<T>(isPresent: Guard<T>): Guard<T | undefined> {
    return (value): value is T | undefined =>
        value === undefined || isPresent(value);
}

export function orNull<T>(isPresent: Guard<T>): Guard<null | T> {
    return (value): value is null | T => value === null || isPresent(value);
}

export function recordOf<T>(isItem: Guard<T>): Guard<Record<string, T>> {
    return (value): value is Record<string, T> =>
        isRecord(value) && Object.values(value).every((item) => isItem(item));
}

export function shape<T extends object>(fields: {
    readonly [Name in keyof T]-?: Guard<T[Name]>;
}): Guard<T> {
    const guards = Object.entries<Guard<unknown>>(fields);
    return (value): value is T =>
        isRecord(value) &&
        guards.every(([name, isField]) => isField(value[name]));
}

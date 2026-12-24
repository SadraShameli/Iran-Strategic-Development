export function approach(
    current: number,
    target: number,
    rate: number,
    seconds: number,
): number {
    return mix(current, target, 1 - Math.exp(-seconds * rate));
}

export function clamp(value: number, low = 0, high = 1): number {
    return Math.min(high, Math.max(low, value));
}

export function mix(from: number, to: number, amount: number): number {
    return from + (to - from) * amount;
}

export function smooth(start: number, end: number, value: number): number {
    const amount = clamp((value - start) / (end - start));
    return amount * amount * (3 - 2 * amount);
}

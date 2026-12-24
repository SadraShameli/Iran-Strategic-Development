const MULTIPLIER = 16_807;
const MODULUS = 2_147_483_647;

export type Random = () => number;

export function seededRandom(seed: number): Random {
    let state = seed;
    return () => {
        state = (state * MULTIPLIER) % MODULUS;
        return state / MODULUS;
    };
}

export function shuffled<T>(items: readonly T[], random: Random): T[] {
    return items
        .map((item) => ({ item, order: random() }))
        .toSorted((a, b) => a.order - b.order)
        .map(({ item }) => item);
}

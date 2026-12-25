const LETTER = /\p{L}/u;

export function typedDirection(text: string): 'auto' | undefined {
    return LETTER.test(text) ? 'auto' : undefined;
}

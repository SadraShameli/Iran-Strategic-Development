export function isOtherMember(
    opener: null | string,
    current: null | string,
): boolean {
    return opener !== null && current !== null && opener !== current;
}

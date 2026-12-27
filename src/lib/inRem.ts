export function inRem(pixels: number): number {
    const { fontSize } = getComputedStyle(document.documentElement);
    return pixels / Number.parseFloat(fontSize);
}

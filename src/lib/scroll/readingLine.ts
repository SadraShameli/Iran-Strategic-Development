const START_PX = 96;

export interface ScrollState {
    readonly clientHeight: number;
    readonly scrollHeight: number;
    readonly scrollTop: number;
}

export function readingLine({
    clientHeight,
    scrollHeight,
    scrollTop,
}: ScrollState): number {
    const room = scrollHeight - clientHeight;
    if (room <= 0) return START_PX;
    const left = Math.max(0, room - scrollTop);
    const progress = Math.max(0, 1 - left / Math.min(room, clientHeight));
    return START_PX + Math.max(0, clientHeight - START_PX) * progress;
}

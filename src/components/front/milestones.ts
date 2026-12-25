import { clamp } from '~/components/front/scene/easing';

export interface Milestone {
    readonly at: number;
    readonly read: number;
}

const START: Milestone = { at: 0, read: 0 };
const END: Milestone = { at: 1, read: 1 };

export function trailPosition(
    read: number,
    milestones: readonly Milestone[],
): number {
    const stops = [START, ...milestones, END].filter(
        (stop, index, all) => stop.read !== all[index + 1]?.read,
    );
    const next = stops.findIndex((stop) => stop.read > read);
    const to = stops[next];
    const from = stops[next - 1];
    if (to === undefined || from === undefined) return clamp(read);
    const length = to.read - from.read;
    const passed = (read - from.read) / length;
    const left = 1 - passed;
    const leaving = speedAt(stops, next - 1) * length;
    const arriving = speedAt(stops, next) * length;
    return (
        from.at * left ** 2 * (1 + 2 * passed) +
        leaving * passed * left ** 2 +
        to.at * passed ** 2 * (1 + 2 * left) -
        arriving * left * passed ** 2
    );
}

function speedAt(stops: readonly Milestone[], index: number): number {
    const before = speedBetween(stops[index - 1], stops[index]);
    const after = speedBetween(stops[index], stops[index + 1]);
    if (before === null || after === null) return before ?? after ?? 0;
    return before + after === 0 ? 0 : (2 * before * after) / (before + after);
}

function speedBetween(
    from: Milestone | undefined,
    to: Milestone | undefined,
): null | number {
    return from && to ? (to.at - from.at) / (to.read - from.read) : null;
}

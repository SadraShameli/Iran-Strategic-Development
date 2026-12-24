import { clamp, mix } from '~/components/front/scene/easing';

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
    const stops = [START, ...milestones, END];
    const next = stops.findIndex((stop) => stop.read > read);
    const to = stops[next];
    const from = stops[next - 1];
    return to === undefined || from === undefined
        ? clamp(read)
        : mix(from.at, to.at, (read - from.read) / (to.read - from.read));
}

export enum LeaveOutcome {
    Left = 'left',
    Stayed = 'stayed',
}

export type Leave = () => Promise<LeaveOutcome>;

type HeldBack = (leave: Leave) => boolean;

const questions = new Set<HeldBack>();

export async function askBeforeLeaving(leave: Leave): Promise<void> {
    for (const isHeldBack of questions) {
        if (isHeldBack(leave)) return;
    }
    await leave();
}

export function onLeaving(isHeldBack: HeldBack): () => void {
    questions.add(isHeldBack);
    return () => {
        questions.delete(isHeldBack);
    };
}

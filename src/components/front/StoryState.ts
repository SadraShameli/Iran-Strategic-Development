export interface StorySnapshot {
    readonly horizon: number;
    readonly isHeld: boolean;
    readonly layer: null | number;
    readonly place: number;
    readonly section: string;
    readonly turn: number;
}

const START: StorySnapshot = {
    horizon: 0,
    isHeld: false,
    layer: 0,
    place: 0,
    section: '',
    turn: 0,
};

export class StoryState {
    readonly #listeners = new Set<() => void>();
    #snapshot = START;

    readonly subscribe = (listener: () => void): (() => void) => {
        this.#listeners.add(listener);
        return () => this.#listeners.delete(listener);
    };

    get current(): StorySnapshot {
        return this.#snapshot;
    }

    update(change: Partial<StorySnapshot>): void {
        const next = { ...this.#snapshot, ...change };
        if (isSame(next, this.#snapshot)) return;
        this.#snapshot = next;
        for (const listener of this.#listeners) listener();
    }
}

function isSame(a: StorySnapshot, b: StorySnapshot): boolean {
    return (
        a.horizon === b.horizon &&
        a.isHeld === b.isHeld &&
        a.layer === b.layer &&
        a.place === b.place &&
        a.section === b.section &&
        a.turn === b.turn
    );
}

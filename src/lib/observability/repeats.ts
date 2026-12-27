import { AsyncLocalStorage } from 'node:async_hooks';

import { codeOf, placesOf } from './scrub.ts';

type Tell = (times: number) => void;

interface Fault {
    tell: Tell;
    times: number;
}

const QUIET_MS = 10 * 60 * 1000;
const MOST_KINDS = 100;
const LINE_BROKE = 'ECONNRESET';
const SENDER_LEFT = 'aborted';

const faults = new Map<string, Fault>();

export function tellOnce(error: unknown, place: string, tell: Tell): void {
    if (hasSenderLeft(error)) {
        return;
    }
    const kind = kindOf(error, place);
    const inContext = AsyncLocalStorage.snapshot();
    const tellThere = (times: number): void => {
        inContext(tell, times);
    };
    const known = faults.get(kind);
    if (known) {
        known.tell = tellThere;
        known.times += 1;
        return;
    }
    if (faults.size >= MOST_KINDS) {
        return;
    }
    const fault = { tell: tellThere, times: 1 };
    faults.set(kind, fault);
    tellNow(kind, fault);
}

function hasSenderLeft(error: unknown): boolean {
    return (
        error instanceof Error &&
        error.message === SENDER_LEFT &&
        codeOf(error) === LINE_BROKE
    );
}

function kindOf(error: unknown, place: string): string {
    if (!(error instanceof Error)) {
        return `${place} ${typeof error}`;
    }
    return [place, error.name, codeOf(error), ...placesOf(error)].join('\n');
}

function tellNow(kind: string, fault: Fault): void {
    const { tell, times } = fault;
    fault.times = 0;
    tell(times);
    setTimeout(() => {
        if (fault.times === 0) {
            faults.delete(kind);
        } else {
            tellNow(kind, fault);
        }
    }, QUIET_MS).unref();
}

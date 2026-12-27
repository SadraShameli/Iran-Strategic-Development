import { AsyncLocalStorage } from 'node:async_hooks';

import { codeOf } from './scrub.ts';

type Tell = (times: number) => void;

interface Fault {
    tell: Tell;
    times: number;
}

const QUIET_MS = 10 * 60 * 1000;
const STACK_LINE = /^\s*at .+$/gm;

const faults = new Map<string, Fault>();

export function tellOnce(error: unknown, place: string, tell: Tell): void {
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
    const fault = { tell: tellThere, times: 1 };
    faults.set(kind, fault);
    tellNow(kind, fault);
}

function kindOf(error: unknown, place: string): string {
    if (!(error instanceof Error)) {
        return `${place} ${typeof error}`;
    }
    const frames = error.stack?.match(STACK_LINE) ?? [];
    return [place, error.name, codeOf(error), ...frames].join('\n');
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

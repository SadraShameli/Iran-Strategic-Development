import { setImmediate } from 'node:timers/promises';
import 'server-only';

const TURN_MS = 25;

export function takeTurns(): () => Promise<void> {
    let end = performance.now() + TURN_MS;
    return async () => {
        if (performance.now() < end) return;
        await setImmediate();
        end = performance.now() + TURN_MS;
    };
}

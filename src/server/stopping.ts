import { subscribe, unsubscribe } from 'node:diagnostics_channel';
import { Server } from 'node:http';

const REQUESTS = 'http.server.request.start';
const SIGNALS = ['SIGTERM', 'SIGINT'] as const;
const ENDS_WITHIN_MS = 10_000;
const LOOK_EVERY_MS = 100;

export function endWithoutWaiting(endsWithinMs = ENDS_WITHIN_MS): void {
    let server: null | Server = null;
    const keepServer = (message: unknown): void => {
        if (
            typeof message !== 'object' ||
            message === null ||
            !('server' in message) ||
            !(message.server instanceof Server)
        ) {
            return;
        }
        ({ server } = message);
        unsubscribe(REQUESTS, keepServer);
    };
    const end = (): void => {
        setInterval(() => {
            server?.closeIdleConnections();
        }, LOOK_EVERY_MS).unref();
        setTimeout(() => {
            console.error('The site stops, although somebody still waits.');
            server?.closeAllConnections();
        }, endsWithinMs).unref();
    };
    subscribe(REQUESTS, keepServer);
    for (const signal of SIGNALS) process.once(signal, end);
}

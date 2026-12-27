import http, { type RequestListener } from 'node:http';

const HOME = 'localhost';
const OWN_COMPUTER = new Set(['127.0.0.1', '[::1]', HOME]);
const ONLY_HOME = "connect-src 'self'; form-action 'self'";
const STARTS_ONCE = [
    '--experimental-vm-modules',
    '--disable-warning=ExperimentalWarning',
];

const { createServer } = http;
const { fetch: ask } = globalThis;

Object.assign(http, {
    createServer: (answer: RequestListener) => {
        const server = createServer((request, response) => {
            response.setHeader('Content-Security-Policy', ONLY_HOME);
            answer(request, response);
        });
        const listen = server.listen.bind(server);
        return Object.assign(server, {
            listen: (port: number, onReady: () => void) =>
                listen(port, HOME, onReady),
        });
    },
});

Object.assign(globalThis, {
    fetch: (input: Request | string | URL, init?: RequestInit) => {
        const { hostname } = new URL(
            input instanceof Request ? input.url : input,
        );
        return OWN_COMPUTER.has(hostname)
            ? ask(input, init)
            : Promise.reject(new Error(`${hostname} is not this computer.`));
    },
});

const program = new URL('cli/index.mjs', import.meta.resolve('react-email'));
process.execArgv.push(...STARTS_ONCE);
process.argv.splice(2, 0, 'dev');
await import(program.href);

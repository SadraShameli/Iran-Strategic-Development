import { ui } from './ui';

const QUERY = /Failed query:[\s\S]*$/u;
const HIDDEN_QUERY = 'A database query failed';

export async function attempt(
    work: () => Promise<void>,
    textOf: (error: unknown) => string = plainText,
): Promise<void> {
    try {
        await work();
    } catch (error) {
        ui.fail(textOf(error));
        process.exitCode = 1;
    }
}

function plainText(error: unknown): string {
    if (!(error instanceof Error)) return String(error);
    const code = 'code' in error ? String(error.code) : error.name;
    const reason = error.message.replace(QUERY, HIDDEN_QUERY) || code;
    return error.cause === undefined
        ? reason
        : `${reason}: ${plainText(error.cause)}`;
}

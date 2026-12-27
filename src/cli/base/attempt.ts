import { ui } from './ui';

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
    return error instanceof Error ? error.message : String(error);
}

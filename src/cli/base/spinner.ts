import ora, { type Ora } from 'ora';

export function startSpinner(text: string): Ora {
    return ora({ stream: process.stdout, text }).start();
}

export async function withSpinner<T>(
    text: string,
    failure: string,
    work: (spinner: Ora) => Promise<T>,
): Promise<T> {
    const spinner = startSpinner(text);
    try {
        const result = await work(spinner);
        spinner.stop();
        return result;
    } catch (error) {
        spinner.fail(failure);
        throw error;
    }
}

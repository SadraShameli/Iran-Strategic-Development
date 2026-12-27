import type { ContactMessage } from '~/lib/site/contactMessage';

export type SendProblem = 'failed' | 'tooMany' | 'unavailable';

const CONTACT_API = '/api/contact';
const PROBLEMS: ReadonlyMap<number, SendProblem> = new Map([
    [429, 'tooMany'],
    [503, 'unavailable'],
]);

export async function sendMessage(
    message: ContactMessage & { readonly id: string; readonly website: string },
): Promise<null | SendProblem> {
    try {
        const response = await fetch(CONTACT_API, {
            body: JSON.stringify(message),
            headers: { 'Content-Type': 'application/json' },
            method: 'POST',
        });
        return response.ok ? null : (PROBLEMS.get(response.status) ?? 'failed');
    } catch {
        return 'failed';
    }
}

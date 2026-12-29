import type { ContactMessage } from '~/lib/site/contactMessage';
import { HUMAN_TOKEN_HEADER } from '~/lib/site/humanCheck';

export type SendProblem = 'failed' | 'tooMany' | 'unavailable' | 'unchecked';

const CONTACT_API = '/api/contact';
const PROBLEMS: ReadonlyMap<number, SendProblem> = new Map([
    [403, 'unchecked'],
    [429, 'tooMany'],
    [503, 'unavailable'],
]);

export async function sendMessage(
    message: ContactMessage & { readonly id: string; readonly website: string },
    token: string,
): Promise<null | SendProblem> {
    try {
        const response = await fetch(CONTACT_API, {
            body: JSON.stringify(message),
            headers: {
                'Content-Type': 'application/json',
                ...(token !== '' && { [HUMAN_TOKEN_HEADER]: token }),
            },
            method: 'POST',
        });
        return response.ok ? null : (PROBLEMS.get(response.status) ?? 'failed');
    } catch {
        return 'failed';
    }
}

import { LeaveOutcome } from '~/hooks/leaveQuestion';
import { getHomeUrl } from '~/lib/access/homeUrl';

export async function signOut(): Promise<LeaveOutcome> {
    try {
        const { authClient } = await import('~/lib/access/authClient');
        const { error } = await authClient.signOut();
        if (error) return LeaveOutcome.Stayed;
    } catch {
        return LeaveOutcome.Stayed;
    }
    globalThis.location.assign(getHomeUrl(globalThis.location.pathname));
    return LeaveOutcome.Left;
}

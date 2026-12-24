import { LeaveOutcome } from '~/hooks/leaveQuestion';
import { authClient } from '~/lib/access/authClient';
import { getHomeUrl } from '~/lib/access/homeUrl';

export async function signOut(): Promise<LeaveOutcome> {
    try {
        const { error } = await authClient.signOut();
        if (error) return LeaveOutcome.Stayed;
    } catch {
        return LeaveOutcome.Stayed;
    }
    globalThis.location.assign(getHomeUrl(globalThis.location.pathname));
    return LeaveOutcome.Left;
}

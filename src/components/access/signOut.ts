import { LeaveOutcome } from '~/hooks/leaveQuestion';
import { getHomeUrl } from '~/lib/access/homeUrl';
import { endSession } from '~/lib/access/loginRequests';

export async function signOut(): Promise<LeaveOutcome> {
    try {
        await endSession();
    } catch {
        return LeaveOutcome.Stayed;
    }
    globalThis.location.assign(getHomeUrl(globalThis.location.pathname));
    return LeaveOutcome.Left;
}

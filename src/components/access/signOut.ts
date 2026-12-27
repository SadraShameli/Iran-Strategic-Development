import { LeaveOutcome } from '~/hooks/leaveQuestion';
import { getHomeUrl } from '~/lib/access/homeUrl';
import { endSession } from '~/lib/access/loginRequests';
import { releaseSiteLeave, takeSiteLeave } from '~/lib/access/siteLeave';

export async function signOut(): Promise<LeaveOutcome> {
    takeSiteLeave();
    try {
        await endSession();
    } catch {
        releaseSiteLeave();
        return LeaveOutcome.Stayed;
    }
    globalThis.location.assign(getHomeUrl(globalThis.location.pathname));
    return LeaveOutcome.Left;
}

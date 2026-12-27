import { LeaveOutcome } from '~/hooks/leaveQuestion';
import { getHomeUrl } from '~/lib/access/homeUrl';
import { endSession } from '~/lib/access/loginRequests';
import { releaseSiteLeave, takeSiteLeave } from '~/lib/access/siteLeave';
import { leaveFor } from '~/lib/request/leaveFor';
import { reloadPage } from '~/lib/request/reloadPage';
import { FailureKind, failureOf } from '~/lib/request/requestFailure';

export async function signOut(memberId: null | string): Promise<LeaveOutcome> {
    takeSiteLeave();
    try {
        await endSession(memberId);
    } catch (error) {
        if (failureOf(error).kind === FailureKind.SignedOut) {
            document.documentElement.hidden = true;
            reloadPage();
            return LeaveOutcome.Left;
        }
        releaseSiteLeave();
        return LeaveOutcome.Stayed;
    }
    await leaveFor(getHomeUrl(globalThis.location.pathname));
    return LeaveOutcome.Left;
}

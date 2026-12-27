import { askBeforeLeaving, LeaveOutcome } from '~/hooks/leaveQuestion';
import { type LazyPart, PartState } from '~/lib/request/LazyPart';
import { reloadPage } from '~/lib/request/reloadPage';

export async function retryPart<T>(part: LazyPart<T>): Promise<void> {
    await part.load();
    if (part.getCurrent().state !== PartState.Failed || !navigator.onLine) {
        return;
    }
    await askBeforeLeaving(() => {
        reloadPage();
        return Promise.resolve(LeaveOutcome.Left);
    });
}

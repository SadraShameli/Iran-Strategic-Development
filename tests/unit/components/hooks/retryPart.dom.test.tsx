import { afterEach, describe, expect, it, vi } from 'vitest';

import { type Leave, onLeaving } from '~/hooks/leaveQuestion';
import { retryPart } from '~/hooks/retryPart';
import { LazyPart, PartState } from '~/lib/request/LazyPart';

describe('asking again for a part that is missing', () => {
    const reload = vi.fn();

    afterEach(() => {
        reload.mockReset();
        vi.unstubAllGlobals();
    });

    function missing(isOnline = true): LazyPart<string> {
        vi.stubGlobal('location', { reload });
        vi.stubGlobal('navigator', { onLine: isOnline });
        return new LazyPart<string>(() => Promise.reject(new Error('gone')));
    }

    it('is enough when the part comes the second time', async () => {
        missing();
        const part = new LazyPart(
            vi
                .fn<() => Promise<string>>()
                .mockRejectedValueOnce(new Error('offline'))
                .mockResolvedValueOnce('reader'),
        );
        await part.load();

        await retryPart(part);

        expect(part.getCurrent().state).toBe(PartState.Ready);
        expect(reload).not.toHaveBeenCalled();
    });

    it('loads the page anew when the part is gone for good', async () => {
        await retryPart(missing());

        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('keeps the page while there is no connection', async () => {
        await retryPart(missing(false));

        expect(reload).not.toHaveBeenCalled();
    });

    it('asks first when a text that is being written would go', async () => {
        const held: Leave[] = [];
        const stop = onLeaving((leave) => {
            held.push(leave);
            return true;
        });

        await retryPart(missing());
        stop();
        expect(reload).not.toHaveBeenCalled();

        await held[0]?.();
        expect(reload).toHaveBeenCalledTimes(1);
    });
});

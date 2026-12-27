import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { useCopied } from '~/hooks/useCopied';

const onFailure = vi.fn();
const writeText = vi.fn<(text: string) => Promise<void>>();

function Copying() {
    const { copy, isCopied } = useCopied();
    return (
        <button
            onClick={() => {
                void copy('garden', onFailure);
            }}
            type="button"
        >
            {isCopied ? 'copied' : 'copy'}
        </button>
    );
}

async function pass(milliseconds: number): Promise<void> {
    await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

describe('useCopied', () => {
    let view: Mounted;

    async function press(): Promise<void> {
        await act(async () => {
            view.container.querySelector('button')?.click();
            await vi.advanceTimersByTimeAsync(0);
        });
    }

    beforeEach(() => {
        vi.useFakeTimers();
        writeText.mockResolvedValue();
        view = mount(<Copying />);
        vi.stubGlobal('navigator', { clipboard: { writeText } });
    });

    afterEach(() => {
        view.unmount();
        vi.useRealTimers();
        vi.resetAllMocks();
    });

    it('says so for three seconds, counted from the last copy', async () => {
        await press();
        expect(writeText).toHaveBeenCalledWith('garden');
        expect(textOf(view.container)).toBe('copied');

        await pass(2000);
        await press();
        await pass(2900);
        expect(textOf(view.container)).toBe('copied');

        await pass(200);
        expect(textOf(view.container)).toBe('copy');
        expect(onFailure).not.toHaveBeenCalled();
    });

    it('leaves a failure to the caller', async () => {
        writeText.mockRejectedValue(new Error('denied'));
        await press();

        expect(onFailure).toHaveBeenCalledTimes(1);
        expect(textOf(view.container)).toBe('copy');
    });
});

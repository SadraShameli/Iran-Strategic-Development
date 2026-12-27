import { afterEach, describe, expect, it, vi } from 'vitest';
import { focus, mount, type Mounted } from '~tests/unit/components/dom';

import { useReturnFocus } from '~/hooks/useReturnFocus';

const CLOSED = 'window-closed';

function Page() {
    const { remember, restore } = useReturnFocus();
    return (
        <>
            <button
                onClick={() => {
                    remember();
                }}
                type="button"
            >
                open
            </button>
            <textarea />
            <div
                ref={(node) => {
                    node?.addEventListener(CLOSED, restore);
                    return () => {
                        node?.removeEventListener(CLOSED, restore);
                    };
                }}
            >
                <input />
            </div>
        </>
    );
}

describe('the focus after a window closes', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    const open = () => {
        view = mount(<Page />);
        const opener = view.container.querySelector('button');
        focus(opener);
        opener?.click();
        const field = view.container.querySelector('input');
        focus(field);
        return {
            field,
            opener,
            text: view.container.querySelector('textarea'),
        };
    };

    const close = (field: Element | null) =>
        field?.parentElement?.dispatchEvent(
            new Event(CLOSED, { cancelable: true }),
        );

    it('returns to what opened it from inside the window', () => {
        const { field, opener } = open();
        close(field);
        expect(document.activeElement).toBe(opener);
    });

    it('leaves the page where it was scrolled to', () => {
        const { field, opener } = open();
        const focused = vi.spyOn(opener ?? document.body, 'focus');
        close(field);
        expect(focused).toHaveBeenCalledWith({ preventScroll: true });
    });

    it('returns to what opened it when nothing has the focus', () => {
        const { field, opener } = open();
        field?.blur();
        close(field);
        expect(document.activeElement).toBe(opener);
    });

    it('stays where it went in the meantime', () => {
        const { field, text } = open();
        focus(text);
        const isUnhandled = close(field);
        expect(document.activeElement).toBe(text);
        expect(isUnhandled).toBe(false);
    });
});

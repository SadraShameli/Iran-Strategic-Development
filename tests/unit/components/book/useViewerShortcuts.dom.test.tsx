import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, press } from '~tests/unit/components/dom';

import { ViewerCommand } from '~/components/book/viewer/shortcuts';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import {
    isShortcutTarget,
    useViewerShortcuts,
} from '~/hooks/useViewerShortcuts';

function Harness({
    handlers,
}: Readonly<{ handlers: Partial<Record<ViewerCommand, () => void>> }>) {
    useViewerShortcuts(handlers);
    return (
        <>
            <input aria-label="Page number" />
            <ToggleGroup aria-label="Layout" type="single">
                <ToggleGroupItem value="a">A</ToggleGroupItem>
            </ToggleGroup>
            <div role="dialog">
                <button type="button">Inside a dialog</button>
            </div>
            <button type="button">Plain button</button>
        </>
    );
}

describe('useViewerShortcuts', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    function render() {
        const handlers = {
            [ViewerCommand.NextPage]: vi.fn(),
            [ViewerCommand.ToggleThumbnails]: vi.fn(),
            [ViewerCommand.ZoomIn]: vi.fn(),
        };
        view = mount(<Harness handlers={handlers} />);
        return handlers;
    }

    it('runs the command bound to a key pressed anywhere on the page', () => {
        const handlers = render();

        press(document.body, 'ArrowLeft');
        press(document.body, 't');
        press(document.body, '=', { metaKey: true });

        expect(handlers[ViewerCommand.NextPage]).toHaveBeenCalledTimes(1);
        expect(handlers[ViewerCommand.ToggleThumbnails]).toHaveBeenCalledTimes(
            1,
        );
        expect(handlers[ViewerCommand.ZoomIn]).toHaveBeenCalledTimes(1);
    });

    it('stops the browser from acting on a handled key', () => {
        render();
        const event = new KeyboardEvent('keydown', {
            bubbles: true,
            cancelable: true,
            ctrlKey: true,
            key: '=',
        });

        document.body.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
    });

    it('leaves typing, dialogs and arrow-key widgets alone', () => {
        const handlers = render();
        const container = view?.container ?? null;

        press(container?.querySelector(':scope input') ?? null, 't');
        press(
            container?.querySelector(':scope [role="dialog"] button') ?? null,
            'ArrowLeft',
        );
        press(
            container?.querySelector(
                ':scope [data-slot="toggle-group-item"]',
            ) ?? null,
            'ArrowLeft',
        );

        expect(handlers[ViewerCommand.ToggleThumbnails]).not.toHaveBeenCalled();
        expect(handlers[ViewerCommand.NextPage]).not.toHaveBeenCalled();
    });

    it('ignores keys without a handler or already handled elsewhere', () => {
        const handlers = render();
        const event = new KeyboardEvent('keydown', {
            bubbles: true,
            cancelable: true,
            key: 'End',
        });

        document.body.dispatchEvent(event);
        const button = view?.container.querySelector(
            ':scope button:last-of-type',
        );
        button?.addEventListener('keydown', (handled) => {
            handled.preventDefault();
        });
        press(button ?? null, 'ArrowLeft');

        expect(event.defaultPrevented).toBe(false);
        expect(handlers[ViewerCommand.NextPage]).not.toHaveBeenCalled();
    });
});

describe('isShortcutTarget', () => {
    it('accepts letters on toggle groups but not arrows', () => {
        const group = document.createElement('div');
        group.dataset.slot = 'toggle-group';
        const item = document.createElement('button');
        group.append(item);

        expect(isShortcutTarget(item, 'f')).toBe(true);
        expect(isShortcutTarget(item, 'ArrowRight')).toBe(false);
        expect(isShortcutTarget(null, 'ArrowRight')).toBe(true);
    });
});

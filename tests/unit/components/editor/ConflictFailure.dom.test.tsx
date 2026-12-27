import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import {
    ConflictDialog,
    type ConflictDialogProps,
} from '~/components/editor/ConflictDialog';
import { FailureKind } from '~/lib/request/requestFailure';

describe('a conflict', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    function show(change: Partial<ConflictDialogProps> = {}): Element | null {
        view = mount(
            <ConflictDialog
                conflict={{ current: null }}
                failure={null}
                isBusy={false}
                mine="ریحان"
                onBack={vi.fn()}
                onClosed={vi.fn()}
                onKeepMine={vi.fn()}
                onTakeTheirs={vi.fn()}
                {...change}
            />,
        );
        return document.body.querySelector('[role="dialog"]');
    }

    it('takes no answer from a key that was meant for the text', () => {
        show();

        expect(document.body.querySelector('h2:focus')).not.toBeNull();
    });

    it('says inside the dialog why my version was not saved', () => {
        const dialog = show({
            failure: { detail: 'Sign in.', kind: FailureKind.SignedOut },
        });

        const alert = dialog?.querySelector('[role="alert"]');
        expect(textOf(alert)).toContain('Your version was not saved');
        expect(textOf(alert)).toContain('Your login has ended');
        expect(alert?.querySelector('a')?.getAttribute('target')).toBe(
            '_blank',
        );
    });
});

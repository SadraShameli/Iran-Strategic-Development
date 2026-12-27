import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { FailedLoad } from '~/components/failure/FailedLoad';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { FailureKind } from '~/lib/request/requestFailure';

describe('FailedLoad', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it.each(Object.values(Locale))(
        'shows a sign, a title, the reason and a second chance in %s',
        (locale) => {
            const onRetry = vi.fn();
            view = mount(
                <FailedLoad
                    failure={{ detail: 'boom', kind: FailureKind.Offline }}
                    onRetry={onRetry}
                />,
                locale,
            );
            const t = textIn(locale, 'common.failure');
            const state = view.container.querySelector('[role="alert"]');

            expect(state?.querySelector('svg')).not.toBeNull();
            expect(textOf(state)).toContain(t('notLoaded'));
            expect(textOf(state)).toContain(t('offline'));
            click(view.container.querySelector('button'));
            expect(onRetry).toHaveBeenCalledOnce();
        },
    );
});

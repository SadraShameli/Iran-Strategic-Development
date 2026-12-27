import { afterEach, describe, expect, it } from 'vitest';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { FailureMessage } from '~/components/failure/FailureMessage';
import { Locale } from '~/lib/i18n/Locale';
import { FailureKind } from '~/lib/request/requestFailure';

describe('FailureMessage', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it.each([
        [Locale.Dutch, 'Er ging iets mis op de website.', 'Details'],
        [Locale.English, 'Something went wrong on the website.', 'Details'],
        [Locale.Persian, 'در وب‌سایت مشکلی پیش آمد.', 'جزئیات'],
    ])(
        'says in %s what happened and opens the details on request',
        (locale, text, label) => {
            const detail = 'HTTP 500: The disk is full.';
            view = mount(
                <FailureMessage
                    failure={{ detail, kind: FailureKind.Broken }}
                />,
                locale,
            );

            expect(textOf(view.container)).toContain(text);
            expect(textOf(view.container)).not.toContain('HTTP');

            const button = view.container.querySelector('button');
            expect(textOf(button)).toBe(label);
            click(button);

            expect(textOf(view.container.querySelector('[dir="ltr"]'))).toBe(
                detail,
            );
        },
    );

    it('has nothing to add when there is no connection', () => {
        view = mount(
            <FailureMessage
                failure={{
                    detail: 'Failed to fetch',
                    kind: FailureKind.Offline,
                }}
            />,
        );

        expect(textOf(view.container)).toContain('internet connection');
        expect(view.container.querySelector('button')).toBeNull();
    });
});

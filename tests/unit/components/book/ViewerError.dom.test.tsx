import { afterEach, describe, expect, it } from 'vitest';

import { ViewerError } from '~/components/book/ViewerError';
import { Locale } from '~/lib/i18n/Locale';

import { mount, type Mounted, textOf } from '../dom';

describe('ViewerError', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it.each([
        [Locale.English, 'The PDF could not be loaded (HTTP 404).'],
        [Locale.Persian, 'پرونده PDF بارگیری نشد (خطای HTTP ۴۰۴).'],
    ])('explains a failed request in %s', (locale, expected) => {
        view = mount(<ViewerError error="ignored" errorStatus={404} />, locale);

        expect(textOf(view.container)).toBe(expected);
    });

    it('shows any other error as it is, left to right', () => {
        view = mount(
            <ViewerError error="Invalid PDF structure." errorStatus={null} />,
            Locale.Persian,
        );

        expect(textOf(view.container)).toBe('Invalid PDF structure.');
        expect(view.container.querySelector('[dir="ltr"]')).not.toBeNull();
    });
});

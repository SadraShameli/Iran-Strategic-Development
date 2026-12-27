import { afterEach, describe, expect, it } from 'vitest';
import { mount, type Mounted } from '~tests/unit/components/dom';

import { CutText } from '~/components/ui/cut-text';
import { Locale } from '~/lib/i18n/Locale';

describe('CutText', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it.each([
        ['سبزی‌های یک بالکن کوچک', Locale.English, 'rtl'],
        ['Herbs for a small balcony', Locale.Persian, 'ltr'],
        ['Compost در باغچه‌های کوچک شهر', Locale.English, 'rtl'],
        ['۱۲', Locale.English, null],
    ])('cuts the end of “%s” in %s', (text, locale, direction) => {
        view = mount(<CutText text={text} />, locale);

        expect(
            view.container
                .querySelector('[data-slot="cut-text"]')
                ?.getAttribute('dir'),
        ).toBe(direction);
    });
});

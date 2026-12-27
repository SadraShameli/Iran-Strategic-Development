import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { Locale, LOCALES } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { SHARE_PICTURE, shareCard, sharePicture } from '~/lib/site/shareCard';

const PUBLIC = path.join(import.meta.dirname, '../../../../public');
const PNG_SIZE_AT = 16;
const MOST_BYTES = 300_000;

describe('the picture of a shared link', () => {
    it.each(LOCALES)(
        'exists in %s with the size it is given',
        async (locale) => {
            const picture = await readFile(
                path.join(PUBLIC, sharePicture(locale)),
            );

            expect({
                height: picture.readUInt32BE(PNG_SIZE_AT + 4),
                width: picture.readUInt32BE(PNG_SIZE_AT),
            }).toEqual(SHARE_PICTURE);
            expect(picture.byteLength).toBeLessThan(MOST_BYTES);
        },
    );

    it.each(LOCALES)('comes with the name of the centre in %s', (locale) => {
        const t = textIn(locale, 'common.site');
        const { openGraph, twitter } = shareCard(locale, t);

        expect(openGraph).toMatchObject({
            images: [{ alt: t('share'), url: sharePicture(locale) }],
            siteName: t('name'),
        });
        expect(twitter).toEqual({ card: 'summary_large_image' });
    });

    it('names British English, like the texts', () => {
        const t = textIn(Locale.English, 'common.site');

        expect(shareCard(Locale.English, t).openGraph).toMatchObject({
            alternateLocale: ['fa_IR', 'nl_NL'],
            locale: 'en_GB',
        });
    });
});

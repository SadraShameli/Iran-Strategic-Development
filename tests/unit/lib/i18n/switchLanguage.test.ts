import { afterEach, describe, expect, it, vi } from 'vitest';

import { keepPage } from '~/lib/i18n/keptPage';
import { Locale } from '~/lib/i18n/Locale';
import { languageUrl, switchLanguage } from '~/lib/i18n/switchLanguage';
import { leaveFor } from '~/lib/request/leaveFor';

vi.mock('~/lib/i18n/keptPage', () => ({ keepPage: vi.fn() }));
vi.mock('~/lib/request/leaveFor', () => ({ leaveFor: vi.fn() }));

describe('switching the language', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it.each([
        [{ block: 1, passed: 0 }, '/nl/contact?q=1'],
        [null, '/nl/contact?q=1#plan'],
    ])(
        'drops the old section link once the place is kept (%o)',
        async (place, address) => {
            vi.stubGlobal('location', {
                hash: '#plan',
                pathname: '/contact',
                search: '?q=1',
            });
            vi.mocked(keepPage).mockReturnValue(place);

            await switchLanguage(Locale.Persian, Locale.Dutch);

            expect(keepPage).toHaveBeenLastCalledWith('/nl/contact');
            expect(leaveFor).toHaveBeenLastCalledWith(address);
        },
    );

    it('stays on the same page, query and place', () => {
        const persian = { hash: '#top', pathname: '/book', search: '?page=3' };
        const english = { ...persian, pathname: '/en/book' };
        expect(languageUrl(persian, Locale.English)).toBe(
            '/en/book?page=3#top',
        );
        expect(languageUrl(english, Locale.Persian)).toBe('/book?page=3#top');
    });

    it('goes between the two front pages', () => {
        const front = { hash: '', pathname: '/', search: '' };
        expect(languageUrl(front, Locale.English)).toBe('/en');
        expect(languageUrl({ ...front, pathname: '/en' }, Locale.Persian)).toBe(
            '/',
        );
    });
});

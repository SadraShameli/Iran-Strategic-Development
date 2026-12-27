import { afterEach, describe, expect, it } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';
import {
    failedSnapshot,
    sampleSnapshot,
} from '~tests/unit/components/fixtures';

import { SectionCards } from '~/components/overview/SectionCards';
import { Locale } from '~/lib/i18n/Locale';

const NOW = Date.parse('2026-10-10T08:02:00.000Z');

function card(view: Mounted, title: string): HTMLElement | undefined {
    return [
        ...view.container.querySelectorAll<HTMLElement>('[data-slot="card"]'),
    ].find((element) => textOf(element).startsWith(title));
}

describe('SectionCards', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('summarises pages, words, chapters and the last update', () => {
        view = mount(<SectionCards now={NOW} snapshot={sampleSnapshot()} />);

        expect(textOf(card(view, 'Pages'))).toContain('60');
        expect(textOf(card(view, 'Words'))).toContain('12,900');
        expect(textOf(card(view, 'Words'))).toContain('70,000 characters');
        expect(textOf(card(view, 'Chapters'))).toContain('4');
        expect(textOf(card(view, 'Chapters'))).toContain(
            '2 written · 2 planned',
        );
        expect(textOf(card(view, 'Last updated'))).toContain('2 min ago');
        expect(textOf(card(view, 'Last updated'))).toContain(
            'Saving renews the PDF',
        );
    });

    it.each([
        [Locale.English, 'Chapters', '1 written'],
        [Locale.Persian, 'فصل‌ها', '۱ نوشته‌شده'],
        [Locale.Dutch, 'Hoofdstukken', '1 geschreven'],
    ])('leaves out a count of zero in %s', (locale, title, text) => {
        const snapshot = sampleSnapshot();
        const stats = { ...snapshot.stats, chapters: 1, plannedChapters: 0 };
        view = mount(
            <SectionCards now={NOW} snapshot={{ ...snapshot, stats }} />,
            locale,
        );

        expect(textOf(card(view, title))).toContain(text);
        expect(textOf(card(view, title))).not.toContain('·');
    });

    it('counts in Persian', () => {
        view = mount(
            <SectionCards now={NOW} snapshot={sampleSnapshot()} />,
            Locale.Persian,
        );

        expect(textOf(card(view, 'فصل‌ها'))).toContain(
            '۲ نوشته‌شده · ۲ در برنامه',
        );
        expect(textOf(card(view, 'آخرین به‌روزرسانی'))).toContain(
            '۲ دقیقه پیش',
        );
    });

    it('says when the last update failed, but keeps the time of the shown version', () => {
        view = mount(<SectionCards now={NOW} snapshot={failedSnapshot()} />);

        expect(textOf(card(view, 'Last updated'))).toContain(
            'The last update failed',
        );
        expect(textOf(card(view, 'Last updated'))).toContain('2 min ago');
        expect(card(view, 'Last updated')?.dataset.state).toBe('failed');
    });

    it.each([
        [Locale.English, 'Last updated', 'Being updated now'],
        [Locale.Persian, 'آخرین به‌روزرسانی', 'در حال به‌روزرسانی'],
        [Locale.Dutch, 'Laatst bijgewerkt', 'Wordt nu bijgewerkt'],
    ])(
        'says in %s that the PDF is being updated, also after a failure',
        (locale, title, text) => {
            view = mount(
                <SectionCards
                    isBuilding
                    now={NOW}
                    snapshot={failedSnapshot()}
                />,
                locale,
            );

            expect(textOf(card(view, title))).toContain(text);
            expect(card(view, title)?.dataset.state).toBeUndefined();
        },
    );

    it('says that a book was never updated', () => {
        view = mount(
            <SectionCards
                now={NOW}
                snapshot={sampleSnapshot({ builtAt: null })}
            />,
        );

        expect(textOf(card(view, 'Last updated'))).toContain('Not yet');
    });
});

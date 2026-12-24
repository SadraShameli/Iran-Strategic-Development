import { afterEach, describe, expect, it } from 'vitest';

import { SectionCards } from '~/components/overview/SectionCards';
import { Locale } from '~/lib/i18n/Locale';

import { mount, type Mounted, textOf } from '../dom';
import { failedSnapshot, sampleSnapshot } from '../fixtures';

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
            '2 written · 2 planned · 1 note',
        );
        expect(textOf(card(view, 'Last updated'))).toContain('2m ago');
        expect(textOf(card(view, 'Last updated'))).toContain(
            'After every save',
        );
    });

    it('counts in Persian', () => {
        view = mount(
            <SectionCards now={NOW} snapshot={sampleSnapshot()} />,
            Locale.Persian,
        );

        expect(textOf(card(view, 'فصل‌ها'))).toContain(
            '۲ نوشته‌شده · ۲ در برنامه · ۱ یادداشت',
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
        expect(textOf(card(view, 'Last updated'))).toContain('2m ago');
        expect(card(view, 'Last updated')?.dataset.state).toBe('failed');
    });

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

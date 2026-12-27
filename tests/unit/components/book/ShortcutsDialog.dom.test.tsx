import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { ShortcutsDialog } from '~/components/book/ShortcutsDialog';
import { Locale } from '~/lib/i18n/Locale';

describe('ShortcutsDialog', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
    });

    it('lists the shortcuts by group with their keys', () => {
        view = mount(<ShortcutsDialog isOpen onOpenChange={vi.fn()} />);
        const dialog = document.body.querySelector('[role="dialog"]');

        expect(textOf(dialog?.querySelector('h2'))).toBe('Keyboard shortcuts');
        expect(
            [...(dialog?.querySelectorAll(':scope h3') ?? [])].map((heading) =>
                textOf(heading),
            ),
        ).toEqual(['Pages', 'Zoom', 'View', 'General']);
        const nextPage = [
            ...(dialog?.querySelectorAll(':scope li') ?? []),
        ].find((row) => textOf(row).startsWith('Next page'));
        expect(
            [
                ...(nextPage?.querySelectorAll(':scope [data-slot="kbd"]') ??
                    []),
            ].map((key) => textOf(key)),
        ).toEqual(['←']);
    });

    it('stays closed until asked', () => {
        view = mount(<ShortcutsDialog isOpen={false} onOpenChange={vi.fn()} />);

        expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    });

    it('explains the same keys in Persian and keeps them left to right', () => {
        view = mount(
            <ShortcutsDialog isOpen onOpenChange={vi.fn()} />,
            Locale.Persian,
        );
        const rows = [
            ...document.body.querySelectorAll(':scope [role="dialog"] li'),
        ];
        const nextChapter = rows.find((row) =>
            textOf(row).startsWith('فصل بعد'),
        );
        const keys = nextChapter?.querySelector('[data-slot="kbd-group"]');

        expect(textOf(document.body.querySelector('h2'))).toBe(
            'میان‌برهای صفحه‌کلید',
        );
        expect(textOf(keys)).toBe('Shift←');
        expect(keys?.getAttribute('dir')).toBe('ltr');
        expect(rows.some((row) => textOf(row).endsWith('دو انگشت'))).toBe(true);
    });
});

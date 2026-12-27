import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, mount, type Mounted, textOf } from '~tests/unit/components/dom';

import { DraftAlert } from '~/components/editor/DraftAlert';
import { Locale } from '~/lib/i18n/Locale';

const DRAFT = {
    baseSha: 'a'.repeat(64),
    savedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    text: 'نیمه‌کاره',
};

function button(view: Mounted, name: string): HTMLButtonElement | null {
    return (
        [...view.container.querySelectorAll('button')].find(
            (candidate) => textOf(candidate) === name,
        ) ?? null
    );
}

describe('DraftAlert', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
    });

    it('offers to restore or discard, and asks before it discards', () => {
        const onRestore = vi.fn();
        const onDiscard = vi.fn();
        view = mount(
            <DraftAlert
                draft={DRAFT}
                isFileMissing={false}
                isMine
                isStale={false}
                onDiscard={onDiscard}
                onLeave={vi.fn()}
                onRestore={onRestore}
                others={0}
            />,
        );

        expect(textOf(view.container)).toContain('5 min ago');
        click(button(view, 'Restore'));
        click(button(view, 'Discard'));
        expect(onRestore).toHaveBeenCalledTimes(1);
        expect(onDiscard).not.toHaveBeenCalled();
        click(document.body.querySelector('[data-slot="alert-dialog-action"]'));
        expect(onDiscard).toHaveBeenCalledTimes(1);
    });

    it('warns when the chapter was saved again after the draft was kept', () => {
        view = mount(
            <DraftAlert
                draft={DRAFT}
                isFileMissing={false}
                isMine
                isStale
                onDiscard={vi.fn()}
                onLeave={vi.fn()}
                onRestore={vi.fn()}
                others={0}
            />,
        );

        expect(textOf(view.container)).toContain(
            'The text was saved again after these changes were kept',
        );
        expect(textOf(view.container)).toContain('compare');
    });

    it('says that a deleted file comes back with the draft, and that older drafts wait', () => {
        view = mount(
            <DraftAlert
                draft={DRAFT}
                isFileMissing
                isMine
                isStale={false}
                onDiscard={vi.fn()}
                onLeave={vi.fn()}
                onRestore={vi.fn()}
                others={2}
            />,
        );

        expect(textOf(view.container)).toContain('the text is created again');
        expect(textOf(view.container)).toContain('2 older drafts');
    });

    it.each([
        [Locale.Dutch, 'Laten staan', 'Het is niet bekend wie'],
        [Locale.English, 'Leave them', 'It is not known who'],
        [Locale.Persian, 'بگذارید بماند', 'معلوم نیست'],
    ])(
        'says in %s that nobody signed the draft, and can leave it',
        (locale, name, explanation) => {
            const onLeave = vi.fn();
            const alert = (isMine: boolean) => (
                <DraftAlert
                    draft={DRAFT}
                    isFileMissing={false}
                    isMine={isMine}
                    isStale={false}
                    onDiscard={vi.fn()}
                    onLeave={onLeave}
                    onRestore={vi.fn()}
                    others={0}
                />
            );
            view = mount(alert(true), locale);
            expect(textOf(view.container)).not.toContain(explanation);
            expect(button(view, name)).toBeNull();

            view.rerender(alert(false));
            expect(textOf(view.container)).toContain(explanation);
            click(button(view, name));

            expect(onLeave).toHaveBeenCalledOnce();
        },
    );
});

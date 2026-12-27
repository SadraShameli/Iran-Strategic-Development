import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    click,
    mount,
    type Mounted,
    press,
    roleNamed,
    settle,
    textOf,
} from '~tests/unit/components/dom';
import { hideTools } from '~tests/unit/components/hiddenTools';

import { SaveState } from '~/components/editor/EditorSession';
import {
    EditorToolbar,
    type EditorToolbarProps,
} from '~/components/editor/EditorToolbar';
import { MarkdownCommand } from '~/lib/book/editing/markdownCommands';
import { Locale } from '~/lib/i18n/Locale';

function button(name: string): HTMLButtonElement | null {
    return (
        [
            ...document.querySelectorAll<HTMLButtonElement>(
                '[role="toolbar"] button',
            ),
        ].find(
            (candidate) =>
                candidate.getAttribute('aria-label') === name ||
                textOf(candidate).startsWith(name),
        ) ?? null
    );
}

function menuItems(): string[] {
    return [...document.body.querySelectorAll('[role="menuitem"]')].map(
        (item) => textOf(item),
    );
}

async function openMenu(label = 'More tools'): Promise<void> {
    press(button(label), 'Enter');
    await settle();
}

describe('EditorToolbar', () => {
    let view: Mounted | undefined;

    afterEach(() => {
        view?.unmount();
        view = undefined;
        document.body.replaceChildren();
        vi.restoreAllMocks();
    });

    function render(
        overrides: Partial<EditorToolbarProps> = {},
        locale = Locale.English,
    ): EditorToolbarProps {
        const props: EditorToolbarProps = {
            canSave: true,
            hasFormatting: true,
            isDirty: false,
            isLocked: false,
            isPdfOpen: false,
            onCommand: vi.fn(),
            onHistory: vi.fn(),
            onPdfChange: vi.fn(),
            onRedo: vi.fn(),
            onSave: vi.fn(),
            onSearch: vi.fn(),
            onUndo: vi.fn(),
            save: SaveState.Idle,
            ...overrides,
        };
        view = mount(<EditorToolbar {...props} />, locale);
        return props;
    }

    it('formats, undoes, finds, shows the history and the PDF, and saves', async () => {
        const props = render();

        press(button('Headings'), 'Enter');
        await settle();
        click(roleNamed('menuitem', 'Section heading'));
        await settle();
        click(button('Half-space'));
        for (const name of [
            'Undo',
            'Redo',
            'Find in this text',
            'History',
            'Book page beside the text',
            'Save',
        ]) {
            click(button(name));
        }

        expect(vi.mocked(props.onCommand).mock.calls).toEqual([
            [MarkdownCommand.Heading2],
            [MarkdownCommand.HalfSpace],
        ]);
        expect(props.onUndo).toHaveBeenCalledTimes(1);
        expect(props.onRedo).toHaveBeenCalledTimes(1);
        expect(props.onSearch).toHaveBeenCalledTimes(1);
        expect(props.onHistory).toHaveBeenCalledTimes(1);
        expect(props.onPdfChange).toHaveBeenCalledWith(true);
        expect(props.onSave).toHaveBeenCalledTimes(1);
    });

    it('moves only the tools without room into the menu', async () => {
        hideTools('blocks', 'half-space');
        render();

        await openMenu();

        expect(menuItems()).toEqual([
            'Half-space',
            'Quote',
            'Bulleted list',
            'Numbered list',
            'Table',
        ]);
    });

    it('names the tools of the menu in Persian', async () => {
        hideTools('headings', 'half-space');
        render({}, Locale.Persian);

        await openMenu('ابزارهای بیشتر');

        expect(menuItems()).toEqual(['عنوان بند', 'عنوان زیربند', 'نیم‌فاصله']);
    });

    it('runs a command once the menu is gone, so the text gets the focus', async () => {
        hideTools('blocks');
        const menusLeft: number[] = [];
        const props = render({
            onCommand: vi.fn(() => {
                menusLeft.push(
                    document.querySelectorAll('[role="menu"]').length,
                );
            }),
        });
        await openMenu();

        click(roleNamed('menuitem', 'Table'));
        await settle();

        expect(props.onCommand).toHaveBeenCalledExactlyOnceWith(
            MarkdownCommand.Table,
        );
        expect(menusLeft).toEqual([0]);
        expect(document.activeElement).not.toBe(button('More tools'));
    });

    it('gives its button the focus before it opens a window, which returns it there', async () => {
        hideTools('search');
        const focused: (Element | null)[] = [];
        render({
            onHistory: vi.fn(() => {
                focused.push(document.activeElement);
            }),
        });
        await openMenu();

        click(roleNamed('menuitem', 'History'));
        await settle();

        expect(focused).toEqual([button('More tools')]);
    });

    it('changes nothing while the text is locked, but still finds and compares', async () => {
        hideTools('emphasis');
        render({ canSave: false, isLocked: true });

        for (const name of ['Quote', 'Undo', 'Redo', 'Save']) {
            expect(button(name)?.disabled).toBe(true);
        }
        expect(button('Find in this text')?.disabled).toBe(false);
        expect(button('History')?.disabled).toBe(false);
        await openMenu();
        expect(roleNamed('menuitem', 'Bold')?.dataset.disabled).toBe('');
    });

    it('shows no formatting for the order of the book', () => {
        render({ hasFormatting: false });

        for (const name of ['Headings', 'Bold', 'Half-space', 'Table']) {
            expect(button(name)).toBeNull();
        }
        expect(button('Undo')).not.toBeNull();
        expect(button('Save')).not.toBeNull();
    });

    it.each([
        [SaveState.Idle, false, 'No changes'],
        [SaveState.Idle, true, 'Not saved yet'],
        [SaveState.Saving, true, 'Saving…'],
        [SaveState.Saved, false, 'Saved'],
        [SaveState.Failed, true, 'Not saved'],
    ])('says beside the save button: %s, changed %s', (save, isDirty, text) => {
        render({ isDirty, save });

        expect(textOf(document.querySelector('[data-slot="save-state"]'))).toBe(
            text,
        );
    });

    it('does not save twice at once', () => {
        render({ save: SaveState.Saving });

        expect(button('Save')?.disabled).toBe(true);
    });
});
